#!/usr/bin/env python3
"""
qa-cdr-coverage.py
──────────────────────────────────────────────────────────────
检查 mock-his 每张源表是否都有对应 CDR 数据。

任何一张表 = 0 都是真 bug — 用户进患者详情某 tab 会看到"暂无"。
"""
import subprocess, sys

# (mock_his_table, cdr_target_table, expected_threshold_multiplier)
# threshold_multiplier = expected CDR rows / mock_his rows (大概 1.0；某些表是 1:N)
COVERAGE = [
    # mock_his                    cdr_target                 min_ratio
    ("patient",                   "cdr_patient",             1.0),  # 1:1
    ("admission",                 "cdr_encounter",           1.0),  # 1:1
    ("diagnosis",                 "cdr_condition",           0.8),
    ("order_long",                "cdr_medication_request",  0.5),  # 只药品
    ("lab_report",                "cdr_lab_report",          0.8),
    # lab_item 落到 cdr_observation（category='lab'，lab_report_id 关联），跟 vital_sign 共表
    ("exam_report",               "cdr_diagnostic_report",   0.8),
    ("progress_note",             "cdr_progress_note",       0.8),
    # vital_sign + lab_item 都进 cdr_observation；ratio 用两者总和 / vital_sign
    ("vital_sign",                "cdr_observation",         0.5),
]

def q(sql):
    """跑 PG 查询返回单个数字"""
    cmd = ["docker", "exec", "-i"]
    return cmd

def get(container, db, sql):
    r = subprocess.run(
        ["docker", "exec", "-i", container, "psql", "-U",
         "mockhis" if container == "inpatient-mock-his" else "inpatient",
         "-d", db, "-tA", "-c", sql],
        capture_output=True, text=True, timeout=10,
    )
    out = r.stdout.strip()
    # 过滤 SET / 第二行才是结果
    for line in out.split("\n"):
        line = line.strip()
        if line and line.isdigit():
            return int(line)
    # 表不存在 → stderr 有 ERROR
    if "does not exist" in (r.stderr or ""):
        return None
    return None

def main():
    failed = []
    rows = []
    for mh, cdr, min_ratio in COVERAGE:
        mh_n = get("inpatient-mock-his", "mock_his", f"SELECT count(*) FROM mock_his.{mh}")
        # CDR 表可能不存在
        try:
            cdr_n = get("inpatient-postgres", "inpatient",
                f"SELECT count(*) FROM {cdr} WHERE source_system='mock-his-dev' OR source_id LIKE 'mock-his-dev:%'")
        except Exception:
            cdr_n = None
        ratio = (cdr_n / mh_n) if (mh_n and cdr_n is not None) else None
        ok = (cdr_n is not None) and (mh_n is None or mh_n == 0 or (ratio is not None and ratio >= min_ratio))
        rows.append((mh, mh_n, cdr, cdr_n, ratio, ok))
        if not ok:
            failed.append((mh, mh_n, cdr, cdr_n, min_ratio))

    print(f"{'mock-his 源':<18} {'rows':>6}   {'cdr 目标':<28} {'rows':>6}   {'ratio':>6}  {'状态'}")
    print("─" * 90)
    for mh, mh_n, cdr, cdr_n, ratio, ok in rows:
        ratio_str = f"{ratio:.1%}" if ratio is not None else "—"
        cdr_n_str = "缺表" if cdr_n is None else str(cdr_n)
        flag = "✓" if ok else "❌"
        print(f"{mh:<18} {str(mh_n or 0):>6}   {cdr:<28} {cdr_n_str:>6}   {ratio_str:>6}  {flag}")

    print()
    if failed:
        print(f"{len(failed)} 张表没接通 — 用户在患者详情对应 tab 会看到'暂无'：")
        for mh, mh_n, cdr, cdr_n, min_r in failed:
            print(f"  ❌ {mh}({mh_n} 行) → {cdr}({cdr_n}) 期望 ≥ {min_r:.0%}")
        sys.exit(1)
    print("✅ 所有 mock-his 表都已映射到 CDR")

if __name__ == "__main__":
    main()
