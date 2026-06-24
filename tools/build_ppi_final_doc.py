from __future__ import annotations

from pathlib import Path

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "deliverables" / "PPI-Single药学服务闭环实施方案-最终版.docx"


BLUE = "2E74B5"
DARK_BLUE = "1F4D78"
LIGHT_BLUE = "E8EEF5"
LIGHT_GREEN = "EAF7EF"
LIGHT_YELLOW = "FFF7E6"
LIGHT_RED = "FDECEC"
GRID = "D9DEE7"


def set_run_font(run, size: int | float | None = None, bold: bool | None = None, color: str | None = None):
    run.font.name = "Calibri"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if color:
        run.font.color.rgb = RGBColor.from_string(color)


def set_cell_shading(cell, fill: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=80, start=120, bottom=80, end=120):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for m, v in {"top": top, "start": start, "bottom": bottom, "end": end}.items():
        node = tc_mar.find(qn(f"w:{m}"))
        if node is None:
            node = OxmlElement(f"w:{m}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(v))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table):
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = f"w:{edge}"
        node = borders.find(qn(tag))
        if node is None:
            node = OxmlElement(tag)
            borders.append(node)
        node.set(qn("w:val"), "single")
        node.set(qn("w:sz"), "4")
        node.set(qn("w:space"), "0")
        node.set(qn("w:color"), GRID)


def repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = tr_pr.find(qn("w:tblHeader"))
    if tbl_header is None:
        tbl_header = OxmlElement("w:tblHeader")
        tr_pr.append(tbl_header)
    tbl_header.set(qn("w:val"), "true")


def set_table_width(table, widths):
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    table.autofit = False
    for row in table.rows:
        for i, cell in enumerate(row.cells):
            cell.width = widths[i]
            tc_pr = cell._tc.get_or_add_tcPr()
            tc_w = tc_pr.first_child_found_in("w:tcW")
            if tc_w is None:
                tc_w = OxmlElement("w:tcW")
                tc_pr.append(tc_w)
            tc_w.set(qn("w:w"), str(int(widths[i].inches * 1440)))
            tc_w.set(qn("w:type"), "dxa")
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_margins(cell)


def add_table(doc, headers, rows, widths, header_fill=LIGHT_BLUE):
    table = doc.add_table(rows=1, cols=len(headers))
    set_table_width(table, widths)
    set_table_borders(table)
    repeat_table_header(table.rows[0])
    hdr = table.rows[0].cells
    for i, text in enumerate(headers):
        hdr[i].text = text
        set_cell_shading(hdr[i], header_fill)
        for p in hdr[i].paragraphs:
            p.paragraph_format.space_after = Pt(0)
            for r in p.runs:
                set_run_font(r, 9.5, True, DARK_BLUE)
    for row in rows:
        cells = table.add_row().cells
        for i, text in enumerate(row):
            cells[i].text = str(text)
            for p in cells[i].paragraphs:
                p.paragraph_format.space_after = Pt(0)
                p.paragraph_format.line_spacing = 1.15
                for r in p.runs:
                    set_run_font(r, 9.2)
    return table


def para(doc, text="", style=None, bold_prefix=None):
    p = doc.add_paragraph(style=style)
    if bold_prefix and text.startswith(bold_prefix):
        run = p.add_run(bold_prefix)
        set_run_font(run, bold=True)
        run2 = p.add_run(text[len(bold_prefix):])
        set_run_font(run2)
    else:
        run = p.add_run(text)
        set_run_font(run)
    return p


def bullet(doc, text):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.25
    run = p.add_run(text)
    set_run_font(run)
    return p


def numbered(doc, text):
    p = doc.add_paragraph(style="List Number")
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.25
    run = p.add_run(text)
    set_run_font(run)
    return p


def callout(doc, title, text, fill=LIGHT_YELLOW):
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    table.autofit = False
    set_table_width(table, [Inches(6.4)])
    set_table_borders(table)
    cell = table.cell(0, 0)
    set_cell_shading(cell, fill)
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run(title)
    set_run_font(r, 10.5, True, DARK_BLUE)
    p2 = cell.add_paragraph()
    p2.paragraph_format.space_after = Pt(0)
    p2.paragraph_format.line_spacing = 1.2
    r2 = p2.add_run(text)
    set_run_font(r2, 9.5)
    return table


def configure_doc(doc):
    section = doc.sections[0]
    section.orientation = WD_ORIENT.PORTRAIT
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(1)
    section.bottom_margin = Inches(1)
    section.left_margin = Inches(1)
    section.right_margin = Inches(1)

    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
    normal.font.size = Pt(11)
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.25

    for name, size, color, before, after in [
        ("Heading 1", 16, BLUE, 18, 10),
        ("Heading 2", 13, BLUE, 14, 7),
        ("Heading 3", 12, DARK_BLUE, 10, 5),
    ]:
        st = styles[name]
        st.font.name = "Calibri"
        st._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
        st.font.size = Pt(size)
        st.font.bold = True
        st.font.color.rgb = RGBColor.from_string(color)
        st.paragraph_format.space_before = Pt(before)
        st.paragraph_format.space_after = Pt(after)
        st.paragraph_format.keep_with_next = True


def add_title(doc):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run("PPI-Single 药学服务闭环实施方案")
    set_run_font(r, 22, True, BLUE)
    p2 = doc.add_paragraph()
    p2.paragraph_format.space_after = Pt(10)
    r2 = p2.add_run("面向南充市中心医院演示：Mock HIS 主动提醒、药师审核、服务留痕、医保检查证据")
    set_run_font(r2, 11.5, False, DARK_BLUE)
    add_table(
        doc,
        ["项目", "当前口径"],
        [
            ["实施范围", "只保留 PPI 合理用药点评主线；抗菌药 Skill 当前未接入，不进入演示。"],
            ["HIS 来源", "使用项目内 Mock HIS，已经映射到 CDR；真实 HIS 后续按同一接口边界替换。"],
            ["主动提醒", "系统按 PPI 在用患者群生成审方待办，不要求药师主动翻患者。"],
            ["当前验证", "qa-full.sh 已全绿：路由、详情、数据断言、Mock HIS 覆盖、全站 71/71 页面均通过。"],
        ],
        [Inches(1.45), Inches(4.95)],
    )


def build():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc = Document()
    configure_doc(doc)
    add_title(doc)

    doc.add_heading("1. 已完成的生产演示闭环", level=1)
    callout(
        doc,
        "结论",
        "现在系统演示主线已经收敛为一个真实可点击流程：Mock HIS -> CDR -> PPI 在用患者群 -> PPI 主动待办 -> PPI-Single 调用 -> 药师服务记录 -> 收费候选 -> Mock HIS 推送 -> 证据包归档。",
        LIGHT_GREEN,
    )
    add_table(
        doc,
        ["环节", "系统页面/接口", "已实现内容", "验证重点"],
        [
            ["数据来源", "Mock HIS + Connector", "患者、住院、诊断、医嘱、检验、影像、病程已映射入 CDR。", "Mock HIS 覆盖检查全部通过。"],
            ["患者圈选", "群组：PPI 在用患者群", "只保留 PPI 主线群组，成员来自当前在用 PPI 医嘱。", "群组详情可打开，memberCount 有值。"],
            ["AI 主动提醒", "工作台/审方待办", "系统生成 PPI 审方任务，药师从待办进入。", "审方列表只剩测患001、测患003两条 PPI。"],
            ["AI 点评", "PPI-Single Skill", "结构化调用外部 Skill，保存 input/output、runId、错误码。", "技能详情、调用历史可打开。"],
            ["药师操作", "处方审核详情", "药师可查看核心信息并执行通过/退改/驳回。", "按钮调用真实接口，非前端假动作。"],
            ["收费留痕", "药学服务费/计费候选", "生成服务记录和收费候选，保留患者、医嘱、药师、时间、证据引用。", "计费列表和详情可打开。"],
            ["HIS 回写", "Mock HIS 推送监控", "将服务记录/收费候选推送到 Mock HIS 形成外部留痕。", "推送监控和详情可打开。"],
            ["证据归档", "PPI workflow evidence", "形成证据包哈希，用于医保检查时证明记录未被篡改。", "测患003已归档 evidence_hash。"],
        ],
        [Inches(1.0), Inches(1.2), Inches(2.75), Inches(1.45)],
    )

    doc.add_heading("2. 演示时应该讲的业务逻辑", level=1)
    for item in [
        "医院不是让药师手工去找 PPI 患者，而是由系统基于 HIS/CDR 数据主动筛出 PPI 在用患者，并在工作台形成待办。",
        "药师打开待办后，先看审方核心：患者身份、床位/科室、诊断、过敏、当前 PPI 医嘱、AI 评估、风险点、建议、审查意见。",
        "药师点击运行 PPI-Single 后，系统保存本次调用的输入、输出、耗时、状态、外部 runId，作为 AI 参与服务的过程留痕。",
        "药师完成审核后，系统生成药学服务记录和收费候选；收费不是凭一句 AI 结论，而是凭患者、医嘱、药师动作、服务内容、HIS 回写和证据包共同支撑。",
        "医保检查时可以按患者或服务单追溯：数据来源、服务过程、药师确认、收费依据、外部推送、证据哈希都能串起来。",
    ]:
        bullet(doc, item)

    doc.add_heading("3. 药师端操作步骤", level=1)
    add_table(
        doc,
        ["步骤", "操作", "页面上应看到什么", "异常判断"],
        [
            ["1", "打开 http://localhost:18800 并登录。", "进入工作台，左侧出现待办分类。", "如果打不开，先看 docker compose ps。"],
            ["2", "进入工作台，点击 PPI 审方待办。", "右侧默认进入审方核心 Tab。", "如果不是 PPI 患者，说明数据被污染。"],
            ["3", "查看患者身份、床位、科室、诊断、过敏、PPI 医嘱。", "核心信息在一个 Tab 内可完成判断。", "出现空白或 -- 应按 QA 失败处理。"],
            ["4", "点击“运行 PPI-Single”。", "工作流状态进入 ai_evaluated，出现 AI 输出/风险建议。", "失败时查看 Skill 调用历史。"],
            ["5", "点击“生成服务记录”。", "服务记录写入，保留药师、患者、医嘱、时间。", "若缺药师/患者/医嘱不能收费。"],
            ["6", "点击“生成收费候选”。", "形成待确认的药学服务收费候选。", "金额以院内价表配置为准，当前演示只形成候选。"],
            ["7", "点击“推送模拟 HIS”。", "HIS 推送监控出现记录。", "推送失败可重试，必须留错误。"],
            ["8", "点击“生成证据包”。", "工作流状态 evidence_archived，出现 evidence_hash。", "无 hash 不能作为完整闭环。"],
        ],
        [Inches(0.45), Inches(1.55), Inches(2.65), Inches(1.75)],
    )

    doc.add_heading("4. 医保检查可提供的收费证据", level=1)
    callout(
        doc,
        "收费口径",
        "系统不直接替医院宣称“必然可报销”。系统交付的是医保检查可核验的服务事实证据链：能证明药师确实对特定患者、特定医嘱做了药学专业服务，并将服务记录与收费候选、HIS 推送、证据包关联。",
        LIGHT_YELLOW,
    )
    add_table(
        doc,
        ["证据类型", "系统留存字段/对象", "证明什么", "检查时怎么拿"],
        [
            ["患者与就诊", "patientId、encounterId、床位、科室、诊断、住院时间", "服务对象真实存在且属于住院场景。", "患者详情、审方详情、CDR。"],
            ["医嘱事实", "medicationRequestId、药品名、剂量、频次、起止时间、状态", "PPI 医嘱真实在用，构成点评对象。", "审方详情、医嘱 Tab。"],
            ["AI 过程", "skillCode、inputJson、outputJson、externalRunId、status、duration", "AI 参与的是结构化点评，不是空白或手工凑数。", "Skill 调用历史、workflow。"],
            ["药师动作", "reviewStatus、decision、pharmacist、decisionTime、reviewOpinion", "药师最终确认/处置，AI 只是辅助。", "审方详情、审计日志。"],
            ["服务记录", "serviceRecordId、serviceType、summary、evidenceRef", "药学服务内容已形成正式记录。", "药学服务费页面。"],
            ["收费候选", "chargeCandidateId、项目编码/名称、患者、医嘱、状态", "收费动作有业务依据，未直接绕过审核。", "计费列表和详情。"],
            ["HIS 回写", "pushId、payload、status、response、retryCount", "服务/收费已同步到 HIS 边界。", "HIS 推送监控。"],
            ["证据包", "evidenceHash、archivedAt、operator、sourceSnapshot", "证据链可追溯、可校验、可防篡改。", "PPI workflow 证据包。"],
        ],
        [Inches(1.0), Inches(1.95), Inches(1.95), Inches(1.5)],
    )

    doc.add_heading("5. 医院演示脚本", level=1)
    for step in [
        "开场：说明当前演示只保留 PPI 主线，抗菌药 Skill 未接入，避免混淆。",
        "展示数据源：进入 Connector，说明 Mock HIS 代表院内 HIS，映射后进入 CDR。",
        "展示群组：打开 PPI 在用患者群，说明系统主动筛人。",
        "展示提醒：进入工作台，点击 PPI 待办，说明药师不是主动翻患者。",
        "展示判断：在审方核心 Tab 解释药师最关心的信息集中呈现。",
        "执行闭环：按运行 PPI-Single、生成服务记录、生成收费候选、推送模拟 HIS、生成证据包顺序点击。",
        "展示医保留痕：打开计费详情、HIS 推送详情、证据 hash，说明检查时如何追溯。",
        "收尾：展示 qa-full.sh 全绿结果，证明不是单页演示，而是全系统可点击。",
    ]:
        numbered(doc, step)

    doc.add_heading("6. 验证清单", level=1)
    add_table(
        doc,
        ["验证项", "命令或页面", "通过标准"],
        [
            ["服务状态", "docker compose ps", "frontend、business-app、ai-engine、postgres、redis healthy；mock-his 可用。"],
            ["完整 QA", "./qa-full.sh", "显示 ALL GREEN。"],
            ["迁移状态", "flyway_schema_history", "V82-V87 success=true。"],
            ["PPI 审方列表", "/prescription-review", "只看到测患001、测患003的注射用泮托拉唑钠。"],
            ["PPI 群组", "/cohorts", "只展示 PPI 在用患者群，成员数有值。"],
            ["PPI 智能体", "/agents", "只展示 PPI 合理用药点评智能体。"],
            ["PPI Skill", "/skills", "PPI-Single 点评可查看、可订阅、接口文档不为空。"],
            ["执行历史", "/agents/{id}/executions", "真实执行记录可点击进入；无假耗时、假 token。"],
            ["证据包", "PPI workflow", "至少一条 evidence_archived 且有 evidence_hash。"],
        ],
        [Inches(1.2), Inches(1.8), Inches(3.4)],
    )

    doc.add_heading("7. 当前真实数据口径", level=1)
    add_table(
        doc,
        ["数据域", "保留内容", "已清理内容"],
        [
            ["审方任务", "2 条 PPI 主线：测患001、测患003。", "非 PPI/错配患者审方任务已软删除。"],
            ["智能体", "PPI 合理用药点评智能体。", "抗菌药、TDM、出院教育等演示智能体已从可见列表清理。"],
            ["群组", "PPI 在用患者群。", "社区肺炎、ICU 高危药审等非本次主线群组已清理。"],
            ["Prompt", "PPI-Single 点评模板。", "出院教育等演示 Prompt 已清理。"],
            ["Skill", "PPI-Single 点评，外部 Skill 系统同步。", "医保目录、PubMed、规则库等空配置/占位 Skill 已清理。"],
            ["执行历史", "真实 PPI 工作流执行。", "早期 seed 演示执行记录已清理。"],
        ],
        [Inches(1.2), Inches(2.6), Inches(2.6)],
    )

    doc.add_heading("8. 后续接入真实 HIS 的边界", level=1)
    for item in [
        "当前实现已经按 Mock HIS 走通，真实 HIS 只替换 Connector endpoint、字段 mapping、HIS 推送地址，不改变药师工作台主流程。",
        "真实收费项目编码、价格、是否可报销，需要由南充市中心医院医保办和信息科按当地价格文件配置；系统负责留痕和候选，不替代医院收费审批。",
        "上线前必须再跑一次全量 QA，并用真实 HIS 测试患者走一遍完整链路：入组、提醒、点评、药师确认、收费候选、HIS 回写、证据包归档。",
    ]:
        bullet(doc, item)

    footer = doc.sections[0].footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = footer.add_run("南充市中心医院 PPI-Single 药学服务闭环实施方案 · 2026-05-28")
    set_run_font(r, 8.5, False, "7A869A")

    doc.save(OUT)
    print(OUT)


if __name__ == "__main__":
    build()
