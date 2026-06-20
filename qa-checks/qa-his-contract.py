#!/usr/bin/env python3
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SQL_FILE = ROOT / "mock-his/pg/init/06_real_integration_contract.sql"

TABLES = [
    "dept_dict",
    "staff_dict",
    "bed_dict",
    "his_event_outbox",
    "pharmacy_advice_writeback",
    "pharmacy_service_writeback",
    "billing_writeback",
    "adr_writeback",
]

MIN_ROWS = {
    "dept_dict": 5,
    "staff_dict": 5,
    "bed_dict": 5,
    "his_event_outbox": 10,
}


def run_psql(sql: str, timeout: int = 20) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [
            "docker", "exec", "-i", "inpatient-mock-his",
            "psql", "-U", "mockhis", "-d", "mock_his", "-tA", "-c", sql,
        ],
        capture_output=True,
        text=True,
        timeout=timeout,
    )


def apply_contract() -> None:
    if not SQL_FILE.exists():
        print(f"❌ HIS 契约 SQL 不存在: {SQL_FILE}")
        raise SystemExit(1)
    proc = subprocess.run(
        [
            "docker", "exec", "-i", "inpatient-mock-his",
            "psql", "-v", "ON_ERROR_STOP=1", "-U", "mockhis", "-d", "mock_his",
        ],
        input=SQL_FILE.read_text(encoding="utf-8"),
        capture_output=True,
        text=True,
        timeout=60,
    )
    if proc.returncode != 0:
        print("❌ HIS 契约 SQL 应用失败")
        print((proc.stderr or proc.stdout)[-2000:])
        raise SystemExit(1)


def table_exists(table: str) -> bool:
    proc = run_psql(
        "SELECT EXISTS ("
        "SELECT 1 FROM information_schema.tables "
        f"WHERE table_schema='mock_his' AND table_name='{table}'"
        ")::int"
    )
    return proc.stdout.strip().endswith("1")


def count(table: str) -> int:
    proc = run_psql(f"SELECT count(*) FROM mock_his.{table}")
    if proc.returncode != 0:
        return -1
    for line in proc.stdout.splitlines():
        line = line.strip()
        if line.isdigit():
            return int(line)
    return -1


def column_exists(table: str, column: str) -> bool:
    proc = run_psql(
        "SELECT EXISTS ("
        "SELECT 1 FROM information_schema.columns "
        f"WHERE table_schema='mock_his' AND table_name='{table}' AND column_name='{column}'"
        ")::int"
    )
    return proc.stdout.strip().endswith("1")


def main() -> int:
    apply_contract()

    failures = []
    for table in TABLES:
        if not table_exists(table):
            failures.append(f"缺表 mock_his.{table}")

    for table, min_rows in MIN_ROWS.items():
        n = count(table)
        if n < min_rows:
            failures.append(f"mock_his.{table} 行数 {n} < {min_rows}")

    required_columns = [
        ("his_event_outbox", "event_no"),
        ("his_event_outbox", "payload_json"),
        ("pharmacy_advice_writeback", "request_no"),
        ("pharmacy_advice_writeback", "ack_message"),
        ("pharmacy_service_writeback", "request_no"),
        ("billing_writeback", "request_no"),
        ("adr_writeback", "request_no"),
    ]
    for table, column in required_columns:
        if not column_exists(table, column):
            failures.append(f"mock_his.{table} 缺少字段 {column}")

    if failures:
        print("❌ HIS 真实对接契约不完整：")
        for item in failures:
            print(f"  - {item}")
        return 1

    print("✅ HIS 沙箱具备主数据、事件流、写回回执 P0 契约")
    return 0


if __name__ == "__main__":
    sys.exit(main())
