"""审方智能体 — 真实业务规则 + LLM 协同。

流程：
1) LLM 调用（vllm-stub 在 dev 环境，生产是 Qwen）— 走 OpenAI 兼容 /v1/chat/completions
2) Pydantic 解析 LLM 输出为 ReviewOutput
3) 不可解析 → 规则审方兜底（永远返回合法 ReviewOutput）

不管 LLM 在不在，端点都返回真实可用的审方结论。
"""
from __future__ import annotations

import json
import re
from typing import List, Literal, Optional

import httpx
from pydantic import BaseModel, Field, ValidationError

from app.config import settings


# ─── 输入 / 输出 schema ─────────────────────────────
RiskLevel = Literal["low", "medium", "high", "critical"]


class PatientContext(BaseModel):
    id: Optional[int] = None
    name: Optional[str] = None
    gender: Optional[str] = None
    age: Optional[int] = None
    allergyHistory: Optional[str] = None
    primaryDiagnosis: Optional[str] = None
    eGFR: Optional[float] = None              # mL/min/1.73m²
    pregnant: Optional[bool] = None


class MedicationContext(BaseModel):
    id: Optional[int] = None
    drugName: str
    drugCode: Optional[str] = None
    dosage: Optional[float] = None
    dosageUnit: Optional[str] = None
    route: Optional[str] = None
    frequency: Optional[str] = None
    durationDays: Optional[int] = None
    prescriberName: Optional[str] = None
    atcCode: Optional[str] = None


class ReviewInput(BaseModel):
    patient: PatientContext
    medication: MedicationContext
    requestId: Optional[str] = None     # business-app 传过来用于幂等


class ReviewFinding(BaseModel):
    type: str                            # allergy / dose / interaction / renal / cross_reaction / restriction / general
    severity: RiskLevel
    description: str
    evidence: Optional[str] = None       # 引用的指南 / 院内规定


class ReviewOutput(BaseModel):
    requestId: Optional[str] = None
    riskLevel: RiskLevel
    findings: List[ReviewFinding] = []
    suggestion: str
    llmUsed: bool = False                # 这次审方是否由 LLM 给出结论（false=兜底规则）
    modelVersion: Optional[str] = None
    promptHash: Optional[str] = None
    inputSnapshotHash: Optional[str] = None


# ─── LLM 调用 ─────────────────────────────────────────
async def _call_llm(req: ReviewInput) -> Optional[ReviewOutput]:
    """尝试让 LLM 给出 JSON 审方结论。失败/解析失败 → None"""
    prompt = _build_prompt(req)
    payload = {
        "model": settings.llm_model,
        "messages": [
            {"role": "system", "content": "你是一名临床药学审方助理。只输出合法 JSON，结构必须严格符合用户给定的 schema。"},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.1,
        # thinking 模型（如 Qwen3.6-FP8）会先做长 chain-of-thought 再吐 JSON，
        # 默认 16 太少会被切断；给 2000 既够 reasoning 也够输出
        "max_tokens": 2000,
        "response_format": {"type": "json_object"},
    }
    try:
        # thinking 模型 reasoning 可能 30 秒以上，超时给 60s
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(
                settings.llm_base_url.rstrip("/") + "/chat/completions",
                json=payload,
                headers={"Authorization": f"Bearer {settings.llm_api_key}"},
            )
            r.raise_for_status()
            data = r.json()
        content = data["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        # 强制套上 schema
        out = ReviewOutput(**parsed, llmUsed=True, modelVersion=settings.llm_model)
        # vllm-stub 返回 {"ok": true} 会缺字段；ValidationError 会落到 fallback
        return out
    except (httpx.HTTPError, json.JSONDecodeError, ValidationError, KeyError, ValueError):
        return None


def _build_prompt(req: ReviewInput) -> str:
    p = req.patient
    m = req.medication
    return (
        "审方任务：根据下列患者信息和处方，识别用药风险并给出建议。\n\n"
        f"患者：{p.name or '—'}，性别 {p.gender or '—'}，年龄 {p.age or '—'}\n"
        f"主诊断：{p.primaryDiagnosis or '—'}\n"
        f"过敏史：{p.allergyHistory or '无'}\n"
        f"eGFR：{p.eGFR if p.eGFR is not None else '未知'}\n"
        f"\n处方：{m.drugName}（{m.dosage or '—'} {m.dosageUnit or ''}，{m.route or '—'} {m.frequency or '—'}）\n"
        "\n请按以下 JSON 返回（严格符合）：\n"
        '{\n'
        '  "riskLevel": "low|medium|high|critical",\n'
        '  "findings": [{"type": "allergy|dose|interaction|renal|cross_reaction|restriction|general", "severity": "...", "description": "...", "evidence": "..."}],\n'
        '  "suggestion": "一句话给医师的建议"\n'
        '}'
    )


# ─── 规则审方兜底 ────────────────────────────────────
_PENICILLIN_RE = re.compile(r"青霉素|阿莫西林|氨苄西林|哌拉西林|苄星青霉素", re.I)
_CEPHALOSPORIN_RE = re.compile(r"头孢", re.I)
_VANCOMYCIN_RE = re.compile(r"万古霉素|去甲万古|替考拉宁", re.I)
_CHEMO_RE = re.compile(r"紫杉醇|卡铂|顺铂|奥沙利|多西他赛|长春|环磷|阿霉素|甲氨蝶呤|吉西他滨", re.I)
_ABX_RE = re.compile(r"头孢|青霉|美罗培南|万古|莫西沙星|哌拉西林|甲硝唑|利奈唑胺|替加环素", re.I)
_NSAID_RE = re.compile(r"布洛芬|双氯芬酸|塞来昔布|阿司匹林|对乙酰氨基酚", re.I)


def _rule_based_review(req: ReviewInput) -> ReviewOutput:
    p = req.patient
    m = req.medication
    findings: List[ReviewFinding] = []
    risk: RiskLevel = "low"

    allergy = p.allergyHistory or ""
    drug = m.drugName

    # ─ 1. 青霉素过敏 + 头孢类（交叉过敏）─
    if (re.search(r"青霉素", allergy) and _CEPHALOSPORIN_RE.search(drug)):
        findings.append(ReviewFinding(
            type="cross_reaction",
            severity="high",
            description="患者既往青霉素过敏，本次拟使用头孢类，存在交叉过敏风险（约 1-2%）。",
            evidence="《抗菌药物临床应用指导原则》2015 版 § 抗菌药物的应用基本原则",
        ))
        risk = "high"

    # ─ 2. 万古霉素 → TDM ─
    if _VANCOMYCIN_RE.search(drug):
        findings.append(ReviewFinding(
            type="general",
            severity="medium",
            description="万古霉素需治疗药物监测（TDM）：建议监测谷浓度（目标 10-20 μg/mL，重症 15-20）。",
            evidence="《万古霉素临床应用中国专家共识》2020",
        ))
        if risk == "low":
            risk = "medium"

    # ─ 3. 肾功不全 + 肾毒性 / 经肾排药 ─
    if p.eGFR is not None and p.eGFR < 60 and (_VANCOMYCIN_RE.search(drug) or "美罗培南" in drug or "阿昔洛韦" in drug or "万古" in drug):
        findings.append(ReviewFinding(
            type="renal",
            severity="high",
            description=f"患者 eGFR {p.eGFR} mL/min/1.73m²，肾功能不全。{drug} 主要经肾排泄，需调整剂量。",
            evidence="药品说明书 & KDIGO 2024",
        ))
        if risk != "critical":
            risk = "high"

    # ─ 4. 化疗药通用风险 ─
    if _CHEMO_RE.search(drug):
        findings.append(ReviewFinding(
            type="general",
            severity="high",
            description="抗肿瘤药物属高警示药，建议双人核对剂量和体表面积计算；监测骨髓抑制和肝肾功。",
            evidence="《肿瘤治疗药物安全管理专家共识》",
        ))
        if risk in ("low", "medium"):
            risk = "high"

    # ─ 5. 抗菌药分级（非限制级 < 限制级 < 特殊级）─
    if _ABX_RE.search(drug):
        if any(x in drug for x in ["美罗培南", "万古霉素", "替加环素", "利奈唑胺"]):
            findings.append(ReviewFinding(
                type="restriction",
                severity="high",
                description=f"{drug} 属特殊使用级抗菌药，需具备抗菌药物处方权的主治医师及以上签发，且需会诊单。",
                evidence="《抗菌药物临床应用管理办法》2012 卫生部第 84 号令",
            ))
            if risk == "low":
                risk = "high"
        elif any(x in drug for x in ["头孢哌酮舒巴坦", "头孢他啶", "莫西沙星", "哌拉西林他唑巴坦"]):
            findings.append(ReviewFinding(
                type="restriction",
                severity="medium",
                description=f"{drug} 属限制使用级抗菌药，需主治医师签发。",
                evidence="《抗菌药物临床应用管理办法》",
            ))
            if risk == "low":
                risk = "medium"

    # ─ 6. NSAIDs + 肾不全 ─
    if _NSAID_RE.search(drug) and p.eGFR is not None and p.eGFR < 60:
        findings.append(ReviewFinding(
            type="renal",
            severity="medium",
            description="NSAID 在肾功不全患者中加重 AKI 风险，建议优先选择对乙酰氨基酚或评估利弊。",
            evidence="KDIGO 2024 §AKI 预防",
        ))
        if risk == "low":
            risk = "medium"

    # ─ 7. 啥都没命中 → 一句通用提示 ─
    if not findings:
        findings.append(ReviewFinding(
            type="general",
            severity="low",
            description="未发现明显风险信号；建议核对剂量、频次、疗程与诊断匹配性。",
            evidence=None,
        ))

    suggestion = "；".join(f.description for f in findings if f.severity in ("high", "critical")) or "建议常规核对，无明显安全提示。"

    return ReviewOutput(
        requestId=req.requestId,
        riskLevel=risk,
        findings=findings,
        suggestion=suggestion,
        llmUsed=False,
        modelVersion=f"rule-based-v1 (fallback for {settings.llm_model})",
    )


# ─── 主入口 ─────────────────────────────────────────
async def review_prescription(req: ReviewInput) -> ReviewOutput:
    out = await _call_llm(req)
    if out is None:
        out = _rule_based_review(req)
    return out
