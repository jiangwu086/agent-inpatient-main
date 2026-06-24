#!/usr/bin/env python3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

CHECKS = [
    ("business-app/src/main/java/cn/chocwell/inpatient/prompt/service/PromptTestService.java",
     ["<placeholder rendered output>", "passed\", true"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/connector/service/ConnectorService.java",
     ["测试成功（mock）", "配置校验通过（mock）", "durationMs\", 42", "durationMs\", 38"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/settings/controller/SettingsController.java",
     ["SMTP test stub", "placeholder"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/knowledge/service/KnowledgeBaseService.java",
     ["已提交重建（占位）", "scheduled\", true"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/skill/service/SkillService.java",
     ["synced\", true", "added\", 0, \"updated\", 0"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/connector/service/ImportTaskService.java",
     ["mockRun", "scheduled\", true", "queued\", true", "处理中（mock", "模拟启动成功", "模拟恢复成功"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/settings/service/SsoProviderService.java",
     ["配置完整（未真正连接", "ok\", ok"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/agent/service/AgentGroupService.java",
     ["scheduled\", true", "模拟调度成功"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/agent/controller/AgentController.java",
     ["exec-\" +", "UUID.randomUUID"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/knowledge/service/KnowledgeDocumentService.java",
     ["scheduled\", true", "ingestStatus(\"processing\")", "只写元数据"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/his/service/EvidenceBundleService.java",
     ["minio://evidence", "模拟 MinIO URI"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/report/service/ReportService.java",
     ["exportPlaceholder", "status\", \"queued", "downloadUrl\", null"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/workbench/service/PpiReviewWorkflowService.java",
     ["MOCK-HIS-PPI-", "模拟 HIS 已接收", "targetSystem\", \"mock-his"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/workbench/controller/PrescriptionReviewController.java",
     ["_ppi-push-mock-his", "ppi_push_mock_his", "模拟 HIS"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/his/adapter/impl/HisConnectorUnavailable.java",
     ["HisPushResult.ok", "HIS-MOCK", "UUID.randomUUID", "伪造 his_ref_no"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/his/adapter/impl/NmpaConnectorUnavailable.java",
     ["setSuccess(true)", "NMPA-MOCK", "Mock NMPA accepted", "Mock 已受理"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/his/adapter/impl/SsoConnectorUnavailable.java",
     ["SsoVerifyResult.ok", "凡是非空 ticket", "sso-user"]),
    ("business-app/src/main/java/cn/chocwell/inpatient/connector/service/DataQualityService.java",
     ["metric(0.942", "metric(0.918", "metric(0.008", "setRawStorageGb(12.5)", "未配置映射", "LLM 抽取置信度低"]),
]


def main():
    failures = []
    for rel, needles in CHECKS:
        text = (ROOT / rel).read_text(encoding="utf-8")
        for needle in needles:
            if needle in text:
                failures.append((rel, needle))

    if failures:
        print("❌ 非 HIS 平台能力存在 mock/placeholder 假成功：")
        for rel, needle in failures:
            print(f"  - {rel}: {needle}")
        raise SystemExit(1)

    print("✅ 非 HIS 平台接口未发现 mock/placeholder 假成功")


if __name__ == "__main__":
    main()
