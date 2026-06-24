#!/usr/bin/env python3
"""
全量静态扫描 frontend/src/pages/**/*.tsx，找疑似"假动作"。

覆盖 anti-pattern：
  1. Modal.confirm({ onOk: () => { message.success(...); ...} })  — 无 API
  2. const handleXxx = () => { ...; message.success(...) }       — 无 API
  3. onClick={() => { ...message.success...}}                    — 行内 inline
  4. onClick={async () => { ...message.success...}}              — 行内 async
  5. useMutation({ mutationFn: () => Promise.resolve(...) })     — 占位 mutation
  6. Form 的 onFinish={(values) => {...message.success...}}      — 表单提交
  7. Popconfirm onConfirm={() => {...message.success...}}        — 确认弹窗
  8. <Drawer onOk> / 同 Modal

判定：函数体 compact 后
  - 含 message.success / message.info
  - 不含任何 *Api.* / fetch( / axios. / .mutate( / .refetch( / Api?.

用法：./.qa-venv/bin/python qa-fake-action-scan.py [--json out.json]
"""
import argparse
import json
import re
from pathlib import Path
from typing import Iterator

ROOT = Path("frontend/src/pages")

API_PATTERN = re.compile(
    r"(?:"
    r"[A-Za-z_][A-Za-z0-9_]*Api\.[A-Za-z_]"      # xxxApi.method
    r"|fetch\s*\("                                # fetch(
    r"|axios\."                                   # axios.
    r"|http\.[a-z]"                               # http.get etc
    r"|\.mutate\s*\("                             # mutation.mutate(
    r"|\.refetch\s*\("                            # query.refetch(
    r"|\.mutateAsync\s*\("                        # mutateAsync
    r"|useApiQuery\s*\("                          # 内嵌 query (re-fetch trigger)
    r"|\bqc\.invalidateQueries\b"                 # 主动失效，说明上层会重新拉
    r")"
)

SUCCESS_PATTERN = re.compile(r"message\.(success|info)")


# ───────── brace 平衡工具 ─────────
def extract_block(text: str, start: int) -> str | None:
    """text[start] 应是 '{'，返回匹配 '}' 前的内容（不含外层 braces）。"""
    if start >= len(text) or text[start] != "{":
        return None
    depth = 0
    in_str = None
    i = start
    while i < len(text):
        c = text[i]
        if in_str:
            if c == "\\":
                i += 2
                continue
            if c == in_str:
                in_str = None
            i += 1
            continue
        if c in "'\"`":
            in_str = c
            i += 1
            continue
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                return text[start + 1 : i]
        i += 1
    return None


def line_at(text: str, idx: int) -> int:
    return text.count("\n", 0, idx) + 1


# ───────── 匹配各 anti-pattern ─────────
PATTERNS = [
    # (label, regex, group_name_or_None_to_get_extra_info)
    ("Modal.confirm.onOk",      re.compile(r"Modal\.confirm\s*\(\s*"), "onOk"),
    ("Modal.error.onOk",        re.compile(r"Modal\.error\s*\(\s*"),   "onOk"),
    ("Modal.warning.onOk",      re.compile(r"Modal\.warning\s*\(\s*"), "onOk"),
    ("handle{...}",             re.compile(r"(?:const|let)\s+(?P<name>handle(?:Save|Submit|Create|Update|Delete|Remove|Confirm|Apply|Publish|Approve|Reject|Disable|Enable|Reset|Trigger|Activate|Run|Send|Test|Sync|Import|Export|Generate|Refresh|Cancel))\s*=\s*(?:async\s*)?\([^)]*\)\s*=>\s*"), None),
    ("行内 onClick",            re.compile(r"onClick\s*=\s*\{\s*(?:async\s*)?\([^)]*\)\s*=>\s*"), None),
    ("行内 onChange",           re.compile(r"onChange\s*=\s*\{\s*(?:async\s*)?\([^)]*\)\s*=>\s*"), None),
    ("Form.onFinish",           re.compile(r"onFinish\s*=\s*\{\s*(?:async\s*)?\([^)]*\)\s*=>\s*"), None),
    ("Popconfirm.onConfirm",    re.compile(r"onConfirm\s*=\s*\{\s*(?:async\s*)?\([^)]*\)\s*=>\s*"), None),
    ("Drawer/Modal.onOk",       re.compile(r"onOk\s*=\s*\{\s*(?:async\s*)?\([^)]*\)\s*=>\s*"), None),
    ("useMutation",             re.compile(r"useMutation\s*\(\s*"), "mutationFn"),
]


def each_block_after(text: str, kw_regex: re.Pattern) -> Iterator[tuple[re.Match, str, int]]:
    """找 kw_regex 后第一个 '{'，yield (match, block_body, brace_idx)。"""
    for m in kw_regex.finditer(text):
        brace = text.find("{", m.end())
        if brace == -1 or brace > m.end() + 80:
            continue
        body = extract_block(text, brace)
        if body is None:
            continue
        yield m, body, brace


def find_nested_callback(body: str, key: str) -> str | None:
    """在对象字面量 body 里找 key 的回调体。key 后允许 : 或 =>。"""
    kw = re.compile(rf"\b{re.escape(key)}\s*:\s*(?:async\s*)?\([^)]*\)\s*=>\s*")
    for m in kw.finditer(body):
        brace = body.find("{", m.end())
        if brace == -1:
            continue
        b = extract_block(body, brace)
        if b is not None:
            return b
    return None


def is_fake(block: str) -> bool:
    compact = " ".join(block.split())
    if not SUCCESS_PATTERN.search(compact):
        return False
    if API_PATTERN.search(compact):
        return False
    # 仅含 return / setState 也不算"声称成功"
    return True


def scan_file(path: Path) -> list[dict]:
    text = path.read_text(encoding="utf-8")
    hits: list[dict] = []

    for label, kw_re, nested in PATTERNS:
        for m, body, brace_idx in each_block_after(text, kw_re):
            if nested:
                inner = find_nested_callback(body, nested)
                if inner is None:
                    continue
                target = inner
            else:
                target = body
            if not is_fake(target):
                continue
            snippet = " ".join(target.split())[:300]
            extra = m.group("name") if "name" in (m.groupdict() or {}) else ""
            hits.append({
                "file": str(path.relative_to(Path("."))),
                "line": line_at(text, m.start()),
                "type": label,
                "name": extra,
                "snippet": snippet,
            })
    return hits


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", default=None, help="同时写 JSON 到该文件")
    args = ap.parse_args()

    all_hits: list[dict] = []
    for tsx in sorted(ROOT.glob("**/*.tsx")):
        all_hits.extend(scan_file(tsx))

    # 也扫描 components 目录（很多动作藏在组件里）
    for tsx in sorted(Path("frontend/src/components").glob("**/*.tsx")):
        all_hits.extend(scan_file(tsx))

    files = {h["file"] for h in all_hits}
    by_file: dict[str, list[dict]] = {}
    for h in all_hits:
        by_file.setdefault(h["file"], []).append(h)

    for f in sorted(by_file):
        print(f"\n{f}")
        for h in sorted(by_file[f], key=lambda x: x["line"]):
            n = f" {h['name']}" if h["name"] else ""
            print(f"  L{h['line']:>4d} · {h['type']}{n}")
            print(f"        {h['snippet'][:200]}")

    print(f"\n=== 共 {len(all_hits)} 处假动作 · {len(files)} 个文件 ===")

    if args.json:
        Path(args.json).write_text(json.dumps(all_hits, ensure_ascii=False, indent=2))
        print(f"已写入 {args.json}")


if __name__ == "__main__":
    main()
