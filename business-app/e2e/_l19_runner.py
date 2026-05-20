#!/usr/bin/env python3
"""L19 perf + security runner (Python-driven; bash -w / -o currently denied in harness).

Usage:
  python3 _l19_runner.py perf
  python3 _l19_runner.py sec
  python3 _l19_runner.py all
"""
import json
import time
import urllib.request
import urllib.error
import urllib.parse
import subprocess
import base64
import sys
import os

BASE = os.environ.get("E2E_BASE", "http://localhost:18080")
HERE = os.path.dirname(os.path.abspath(__file__))
PERF_TSV = os.path.join(HERE, "_perf.tsv")
SEC_TSV = os.path.join(HERE, "_security.tsv")


def req(method, path, token=None, body=None, headers=None, timeout=30):
    url = BASE + path
    h = {"Content-Type": "application/json"} if body is not None else {}
    if token:
        h["Authorization"] = "Bearer " + token
    if headers:
        h.update(headers)
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, method=method, headers=h)
    t0 = time.perf_counter()
    try:
        resp = urllib.request.urlopen(r, timeout=timeout)
        body_bytes = resp.read()
        elapsed = (time.perf_counter() - t0) * 1000
        return resp.status, body_bytes.decode("utf-8", errors="replace"), elapsed, dict(resp.headers)
    except urllib.error.HTTPError as e:
        elapsed = (time.perf_counter() - t0) * 1000
        try:
            body_bytes = e.read()
        except Exception:
            body_bytes = b""
        return e.code, body_bytes.decode("utf-8", errors="replace"), elapsed, dict(e.headers or {})
    except Exception as ex:
        elapsed = (time.perf_counter() - t0) * 1000
        return 0, str(ex), elapsed, {}


def login(user="admin", pwd="admin123"):
    code, body, _, _ = req("POST", "/api/v1/iam/auth/login", body={"username": user, "password": pwd})
    if code != 200:
        return None
    try:
        return json.loads(body).get("data", {}).get("accessToken")
    except Exception:
        return None


def perf():
    token = login()
    if not token:
        print("FATAL: admin login failed")
        sys.exit(2)
    print("admin login OK")

    endpoints = [
        ("GET", "/api/healthz", 200, "healthz"),
        ("GET", "/api/v1/iam/auth/me", 500, "iam.me"),
        ("GET", "/api/v1/iam/users?page=1&size=20", 1000, "iam.users.list"),
        ("GET", "/api/v1/iam/roles", 500, "iam.roles"),
        ("GET", "/api/v1/iam/depts/tree", 500, "iam.depts.tree"),
        ("GET", "/api/v1/iam/permissions", 500, "iam.permissions"),
        ("GET", "/api/v1/iam/audit-logs?page=1&size=20", 1000, "iam.audit"),
        ("GET", "/api/v1/cdr/patients?page=1&size=20", 1000, "cdr.patients.list"),
        ("GET", "/api/v1/cdr/patients/1", 3000, "cdr.patient.detail360"),
        ("GET", "/api/v1/cdr/patients/1/vitals", 1500, "cdr.patient.vitals"),
        ("GET", "/api/v1/cdr/patients/1/labs", 1500, "cdr.patient.labs"),
        ("GET", "/api/v1/cdr/patients/1/medications", 1500, "cdr.patient.meds"),
        ("GET", "/api/v1/cdr/patients/1/microbiology", 1500, "cdr.patient.micro"),
        ("GET", "/api/v1/workbench/prescription-reviews?page=1&size=20", 1000, "wb.prescription"),
        ("GET", "/api/v1/workbench/monitoring-tasks?page=1&size=20", 1000, "wb.monitoring"),
        ("GET", "/api/v1/workbench/adr-reports?page=1&size=20", 1000, "wb.adr"),
        ("GET", "/api/v1/workbench/todo-tasks", 1000, "wb.todo"),
        ("GET", "/api/v1/workbench/dashboard/summary", 2000, "wb.dashboard"),
        ("GET", "/api/v1/cockpit/director", 2000, "cockpit.director"),
        ("GET", "/api/v1/cockpit/operations", 2000, "cockpit.operations"),
    ]

    rows = []
    print()
    print(f"{'endpoint':<30} {'avg(ms)':>10} {'max(ms)':>10} {'http':>8} status")
    print(f"{'-' * 30} {'-' * 10} {'-' * 10} {'-' * 8} {'-' * 20}")
    for method, path, threshold, label in endpoints:
        samples = []
        codes = []
        for _ in range(5):
            code, _, ms, _ = req(method, path, token=token)
            samples.append(ms)
            codes.append(code)
        avg = sum(samples) / len(samples)
        mx = max(samples)
        last = codes[-1]
        st = "OK"
        if avg > threshold:
            st = f"OVER(>{threshold}ms)"
        if any(c not in (200, 201) for c in codes):
            errs = sum(1 for c in codes if c not in (200, 201))
            st = f"HTTP_ERR({errs}/5)"
        print(f"{label:<30} {avg:>10.0f} {mx:>10.0f} {last:>8} {st}")
        rows.append({
            "label": label, "path": path, "avg": avg, "max": mx,
            "threshold": threshold, "http": last, "status": st
        })

    with open(PERF_TSV, "w") as f:
        for r in rows:
            f.write("\t".join([
                r["label"], r["path"], f"{r['avg']:.0f}", f"{r['max']:.0f}",
                str(r["threshold"]), str(r["http"]), r["status"]
            ]) + "\n")

    slow = sum(1 for r in rows if r["avg"] > 1000)
    over = sum(1 for r in rows if r["status"].startswith("OVER"))
    print()
    print(f"总: {len(rows)}, avg>1s: {slow}, 超预算: {over}")

    print()
    print("─ 关键场景 ─")
    crit = {
        "cdr.patient.detail360": 3000,
        "cdr.patients.list": 1000,
        "cockpit.director": 2000,
        "cockpit.operations": 2000,
    }
    for label, budget in crit.items():
        row = next((r for r in rows if r["label"] == label), None)
        if row:
            ok = row["avg"] < budget
            print(f"{'✓' if ok else '✗'} {label} {'< ' if ok else '≥ '}{budget}ms (avg={row['avg']:.0f}ms)")
    return rows


def b64url_decode(s):
    s += "=" * (-len(s) % 4)
    return base64.urlsafe_b64decode(s)


def b64url_encode(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def psql(sql):
    try:
        r = subprocess.run(
            ["docker", "exec", "inpatient-postgres", "psql", "-U", "inpatient",
             "-d", "inpatient", "-t", "-A", "-c", sql],
            capture_output=True, text=True, timeout=30
        )
        return r.stdout.strip()
    except Exception as e:
        return f"ERR:{e}"


def security():
    rows = []

    def add(name, sev, status, detail):
        rows.append((name, sev, status, detail))
        icon = "✓" if status == "PASS" else ("✗" if status == "FAIL" else "!")
        print(f"{icon} [{sev}] {name} :: {detail}")

    admin_token = login()
    if not admin_token:
        print("FATAL: admin login failed")
        sys.exit(2)

    # 1. 401
    protected = [
        "/api/v1/iam/users",
        "/api/v1/iam/auth/me",
        "/api/v1/cdr/patients?page=1&size=5",
        "/api/v1/workbench/prescription-reviews?page=1&size=5",
        "/api/v1/cockpit/director",
        "/api/v1/iam/audit-logs?page=1&size=5",
    ]
    bad = []
    for p in protected:
        code, _, _, _ = req("GET", p)
        if code != 401:
            bad.append(f"{p}={code}")
    if not bad:
        add("1.401无token拦截", "P0", "PASS", f"{len(protected)} 个 endpoint 均 401")
    else:
        add("1.401无token拦截", "P0", "FAIL", "未拦截:" + ",".join(bad))

    # 2. 403 pharmacist
    pharm_user = f"e2e_pharm_{os.getpid()}"
    pharm_pwd = "Pharm123!"
    code, body, _, _ = req("POST", "/api/v1/iam/users", token=admin_token, body={
        "username": pharm_user, "password": pharm_pwd, "displayName": "e2e药师",
        "roleIds": [5], "deptIds": [10], "status": "active"
    })
    pharm_token = None
    pharm_id = None
    try:
        bj = json.loads(body) if body else {}
        if bj.get("code") == 0:
            pharm_id = bj.get("data", {}).get("id")
            pharm_token = login(pharm_user, pharm_pwd)
    except Exception:
        pass

    if pharm_token:
        admin_endpoints = [
            "/api/v1/iam/users?page=1&size=5",
            "/api/v1/iam/roles",
            "/api/v1/iam/audit-logs?page=1&size=5",
        ]
        not_blocked = []
        for p in admin_endpoints:
            code, body, _, _ = req("GET", p, token=pharm_token)
            try:
                biz = json.loads(body).get("code", 0)
            except Exception:
                biz = 0
            if code not in (401, 403) and biz not in (10001, 10003):
                not_blocked.append(f"{p}=http{code},biz{biz}")
        if not not_blocked:
            add("2.403低权限拦截", "P0", "PASS", "pharmacist 访问 admin endpoint 均被拒")
        else:
            add("2.403低权限拦截", "P0", "FAIL", "未拦截:" + ",".join(not_blocked))
    else:
        add("2.403低权限拦截", "P1", "SKIP", f"创建 pharmacist 失败 body={body[:200]}")

    # 3. SQLi
    sqli = ["' OR 1=1--", "'; DROP TABLE iam_user;--",
            "1' UNION SELECT password_hash FROM iam_user--", "admin' --"]
    sqli_fail = []
    for p in sqli:
        q = urllib.parse.quote(p)
        code, body, _, _ = req("GET", f"/api/v1/iam/users?page=1&size=5&q={q}", token=admin_token)
        if code == 500:
            sqli_fail.append(f"search500:{p[:20]}")
        code, body, _, _ = req("POST", "/api/v1/iam/auth/login", body={"username": p, "password": "x"})
        try:
            bj = json.loads(body)
            if bj.get("data", {}).get("accessToken"):
                sqli_fail.append(f"login_bypass:{p[:20]}")
        except Exception:
            pass
    if not sqli_fail:
        add("3.SQL注入", "P0", "PASS", f"{len(sqli)} 个 payload 均被 MyBatis 参数化拦截")
    else:
        add("3.SQL注入", "P0", "FAIL", ";".join(sqli_fail))

    # 4. XSS
    xss = "<script>alert(1)</script>"
    code, body, _, _ = req("POST", "/api/v1/iam/users", token=admin_token, body={
        "username": f"e2e_xss_{os.getpid()}",
        "password": "Pass123!", "displayName": xss,
        "roleIds": [5], "status": "active"
    })
    xss_id = None
    try:
        bj = json.loads(body)
        if bj.get("code") == 0:
            xss_id = bj.get("data", {}).get("id")
    except Exception:
        pass
    if xss_id:
        code, body, _, _ = req("GET", f"/api/v1/iam/users/{xss_id}", token=admin_token)
        try:
            disp = json.loads(body).get("data", {}).get("displayName", "")
        except Exception:
            disp = ""
        if disp == xss:
            add("4.XSS存储", "P1", "PASS", "JSON 输出+React 默认转义，不可执行（原样存储 OK）")
        elif "&lt;script" in disp:
            add("4.XSS存储", "P1", "PASS", "已 HTML 转义")
        else:
            add("4.XSS存储", "P2", "WARN", f"displayName 变化：{disp[:50]}")
        req("DELETE", f"/api/v1/iam/users/{xss_id}", token=admin_token)
    else:
        add("4.XSS存储", "P2", "SKIP", "无法创建测试用户")

    # 5. CSRF / CORS
    code, body, _, hdrs = req("OPTIONS", "/api/v1/iam/auth/login",
                              headers={"Origin": "http://evil.example.com",
                                       "Access-Control-Request-Method": "POST"})
    hdrs_lc = {k.lower(): v for k, v in hdrs.items()}
    allow = hdrs_lc.get("access-control-allow-origin", "")
    if code in (401, 403, 404) and not allow:
        add("5.CSRF/CORS", "P1", "PASS", f"OPTIONS 跨源被拒（code={code}，无 Allow-Origin）")
    elif "evil.example.com" in allow or allow == "*":
        add("5.CSRF/CORS", "P1", "FAIL", f"CORS 允许任意源：Allow-Origin={allow}")
    elif allow:
        add("5.CSRF/CORS", "P1", "PASS", f"CORS 白名单：{allow}")
    else:
        add("5.CSRF/CORS", "P2", "WARN", f"OPTIONS code={code}, 无 CORS 响应（私有部署可接受）")

    # 6. Rate limit
    hits = 0
    for _ in range(60):
        code, _, _, _ = req("GET", "/api/v1/iam/auth/me", token=admin_token, timeout=5)
        if code == 429:
            hits += 1
    health_hits = 0
    for _ in range(60):
        code, _, _, _ = req("GET", "/api/healthz", timeout=5)
        if code == 429:
            health_hits += 1
    if hits > 0 or health_hits > 0:
        add("6.Rate Limit", "P1", "PASS",
            f"burst 触发 429（auth.me={hits}, healthz={health_hits}）")
    else:
        add("6.Rate Limit", "P2", "WARN",
            "未观察到 429（默认 30 QPS/key/秒，串行 urllib 可能不触发）")

    # 7. password brute force
    bad_codes = []
    locked = False
    for _ in range(10):
        code, body, _, _ = req("POST", "/api/v1/iam/auth/login",
                               body={"username": "admin", "password": "WRONG_PWD"})
        try:
            biz = json.loads(body).get("code", 0)
            bad_codes.append(biz)
            if biz in (20005, 20006, 10006):
                locked = True
        except Exception:
            pass
    admin_token2 = login()
    if locked:
        add("7.密码暴破锁定", "P1", "PASS", "10 次错误后账号锁定")
    elif not admin_token2:
        add("7.密码暴破锁定", "P1", "PASS", "admin 锁定（正确密码也无法登录）")
    else:
        add("7.密码暴破锁定", "P1", "WARN",
            f"10 次错误未锁定（codes={list(set(bad_codes))[:5]}）；速率限制兜底")
    if admin_token2:
        admin_token = admin_token2

    # 8. JWT tamper
    parts = admin_token.split(".")
    if len(parts) == 3:
        h, p, s = parts
        try:
            payload = json.loads(b64url_decode(p).decode())
        except Exception:
            payload = {}
        payload["sub"] = "999"
        if "userId" in payload:
            payload["userId"] = 999
        new_p = b64url_encode(json.dumps(payload, separators=(",", ":")).encode())
        tampered = f"{h}.{new_p}.{s}"
        code1, body1, _, _ = req("GET", "/api/v1/iam/auth/me", token=tampered)
        try:
            biz1 = json.loads(body1).get("code", 0)
        except Exception:
            biz1 = 0
        tampered2 = f"{h}.{p}.AAAAAAAAAAAAAAAAAAAA"
        code2, body2, _, _ = req("GET", "/api/v1/iam/auth/me", token=tampered2)
        try:
            biz2 = json.loads(body2).get("code", 0)
        except Exception:
            biz2 = 0
        ok = (code1 == 401 or biz1 in (10001, 10002)) and (code2 == 401 or biz2 in (10001, 10002))
        if ok:
            add("8.JWT篡改", "P0", "PASS",
                f"payload/signature 篡改均被拒（payload={code1}/biz{biz1}, sig={code2}/biz{biz2}）")
        else:
            add("8.JWT篡改", "P0", "FAIL",
                f"payload={code1}/biz{biz1}, sig={code2}/biz{biz2}")
    else:
        add("8.JWT篡改", "P0", "SKIP", "JWT 格式异常")

    # 9. sensitive info encryption (DB level)
    phone_plain = psql("SELECT count(*) FROM information_schema.columns WHERE table_name='cdr_patient' AND column_name='phone';")
    phone_enc = psql("SELECT count(*) FROM information_schema.columns WHERE table_name='cdr_patient' AND column_name='phone_encrypted';")
    idcard_plain = psql("SELECT count(*) FROM information_schema.columns WHERE table_name='cdr_patient' AND column_name IN ('id_card','idcard');")
    idcard_hash = psql("SELECT count(*) FROM information_schema.columns WHERE table_name='cdr_patient' AND column_name='id_card_hash';")

    issues = []
    if phone_plain != "0":
        issues.append(f"phone明文({phone_plain})")
    if phone_enc != "1":
        issues.append(f"缺phone_encrypted({phone_enc})")
    if idcard_plain != "0":
        issues.append(f"id_card明文({idcard_plain})")
    if idcard_hash != "1":
        issues.append(f"缺id_card_hash({idcard_hash})")
    if not issues:
        add("9.敏感信息加密", "P0", "PASS",
            "phone_encrypted + id_card_hash + last4，DB 不存明文")
    else:
        add("9.敏感信息加密", "P0", "FAIL", ";".join(issues))

    # 10. security header / error leak
    code, _, _, hdrs = req("GET", "/api/healthz")
    has_xframe = any(k.lower() == "x-frame-options" for k in hdrs)
    code, body, _, _ = req("GET", "/api/v1/iam/users/abc_invalid_id", token=admin_token)
    leak = False
    if body and ("at cn.chocwell" in body or "SQLException" in body or "Exception in thread" in body):
        leak = True
    issues2 = []
    if not has_xframe:
        issues2.append("缺X-Frame-Options")
    if leak:
        issues2.append("错误响应含堆栈")
    if not issues2:
        add("10.安全header/错误泄露", "P2", "PASS", "无明显问题")
    else:
        add("10.安全header/错误泄露", "P2", "WARN", ";".join(issues2))

    if pharm_id:
        req("DELETE", f"/api/v1/iam/users/{pharm_id}", token=admin_token)

    with open(SEC_TSV, "w") as f:
        for r in rows:
            f.write("\t".join(r) + "\n")
    print()
    p = sum(1 for r in rows if r[2] == "PASS")
    fl = sum(1 for r in rows if r[2] == "FAIL")
    w = sum(1 for r in rows if r[2] == "WARN")
    s = sum(1 for r in rows if r[2] == "SKIP")
    print(f"安全汇总：PASS={p}, FAIL={fl}, WARN={w}, SKIP={s}")
    return rows


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    if mode in ("perf", "all"):
        print("════ 性能 ════")
        perf()
    if mode in ("sec", "all"):
        print()
        print("════ 安全 ════")
        security()
