#!/usr/bin/env python3
"""
扫描前端里会误导用户的本地模拟成功入口。

允许 mock-his 作为 HIS 边界替身；不允许平台内部按钮展示“mock 成功/演示成功”。
"""
from pathlib import Path

ROOTS = [Path("frontend/src/pages"), Path("frontend/src/api")]

BAD_PHRASES = [
    "（mock）",
    "mock 输出",
    "用 mock 数据",
    "模拟输入并运行",
    "演示中未接后端",
    "测试已运行",
    "CSV 已开始下载（mock）",
    "上传文档（mock）",
    "预览（mock）",
    "删除（mock）",
    "Bearer Token (mock)",
    "handleFakeUpload",
    "mockNames",
    "fakeChunks",
    "模拟添加文件",
    "exec-mock-",
    "exec-retry-",
    "已加入重建队列",
    "_ppi-push-mock-his",
    "推送模拟 HIS",
    "模拟 HIS 写回",
    "模拟 HIS 接收",
]

ALLOW_FILES = {
    # HIS 域允许使用 mock-his 作为医院 HIS 替身；这里仍禁止上面那些假成功短语。
}


def main() -> int:
    hits = []
    for root in ROOTS:
        for p in root.rglob("*"):
            if p.suffix not in {".ts", ".tsx"} or p in ALLOW_FILES:
                continue
            text = p.read_text(encoding="utf-8")
            for lineno, line in enumerate(text.splitlines(), 1):
                for phrase in BAD_PHRASES:
                    if phrase in line:
                        hits.append((p, lineno, phrase, line.strip()))

    if hits:
      print("❌ 前端存在平台内部 mock/演示假成功入口：")
      for p, lineno, phrase, line in hits:
          print(f"  - {p}:{lineno} [{phrase}] {line}")
      return 1

    print("✅ 前端未发现平台内部 mock/演示假成功入口")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
