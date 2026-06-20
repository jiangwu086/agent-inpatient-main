from __future__ import annotations

from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION_START
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt, RGBColor


OUT = Path("deliverables/PPI-Single药学服务闭环实施方案.docx")


BLUE = RGBColor(46, 116, 181)
DARK_BLUE = RGBColor(31, 77, 120)
INK = RGBColor(31, 41, 55)
MUTED = RGBColor(100, 116, 139)
LIGHT_BLUE = "EAF2FB"
LIGHT_GRAY = "F2F4F7"
PALE_YELLOW = "FFF8E6"
PALE_GREEN = "EAF7EF"
PALE_RED = "FDECEC"


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_width(cell, width_cm: float) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(int(Cm(width_cm).twips)))
    tc_w.set(qn("w:type"), "dxa")


def set_table_width(table, width_cm: float) -> None:
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    tbl_pr = table._tbl.tblPr
    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:w"), str(int(Cm(width_cm).twips)))
    tbl_w.set(qn("w:type"), "dxa")


def set_repeat_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def set_cell_text(cell, text: str, bold: bool = False, color: RGBColor | None = None) -> None:
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run(text)
    run.bold = bold
    run.font.size = Pt(9.5)
    run.font.name = "Calibri"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
    if color:
        run.font.color.rgb = color
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def add_table(doc: Document, headers: list[str], rows: list[list[str]], widths: list[float]):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    set_table_width(table, 16.2)
    hdr = table.rows[0]
    set_repeat_table_header(hdr)
    for i, h in enumerate(headers):
        set_cell_width(hdr.cells[i], widths[i])
        set_cell_shading(hdr.cells[i], LIGHT_GRAY)
        set_cell_text(hdr.cells[i], h, bold=True, color=DARK_BLUE)
    for row in rows:
        cells = table.add_row().cells
        for i, value in enumerate(row):
            set_cell_width(cells[i], widths[i])
            set_cell_text(cells[i], value)
    doc.add_paragraph()
    return table


def add_callout(doc: Document, title: str, body: str, fill: str = LIGHT_BLUE) -> None:
    table = doc.add_table(rows=1, cols=1)
    table.style = "Table Grid"
    set_table_width(table, 16.2)
    cell = table.cell(0, 0)
    set_cell_shading(cell, fill)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(title)
    r.bold = True
    r.font.color.rgb = DARK_BLUE
    r.font.size = Pt(10.5)
    r.font.name = "Calibri"
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
    p2 = cell.add_paragraph()
    p2.paragraph_format.space_after = Pt(0)
    r2 = p2.add_run(body)
    r2.font.size = Pt(10)
    r2.font.color.rgb = INK
    r2.font.name = "Calibri"
    r2._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
    doc.add_paragraph()


def add_para(doc: Document, text: str = "", style: str | None = None, bold: bool = False) -> None:
    p = doc.add_paragraph(style=style)
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run(text)
    r.font.size = Pt(10.5)
    r.font.name = "Calibri"
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
    r.bold = bold


def add_bullet(doc: Document, text: str) -> None:
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(text)
    r.font.size = Pt(10.5)
    r.font.name = "Calibri"
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")


def add_number(doc: Document, text: str) -> None:
    p = doc.add_paragraph(style="List Number")
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(text)
    r.font.size = Pt(10.5)
    r.font.name = "Calibri"
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")


def set_styles(doc: Document) -> None:
    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
    normal.font.size = Pt(10.5)
    normal.paragraph_format.line_spacing = 1.10
    normal.paragraph_format.space_after = Pt(6)

    for name, size, color, before, after in [
        ("Heading 1", 16, BLUE, 16, 8),
        ("Heading 2", 13, BLUE, 12, 6),
        ("Heading 3", 12, DARK_BLUE, 8, 4),
    ]:
        s = doc.styles[name]
        s.font.name = "Calibri"
        s._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
        s.font.size = Pt(size)
        s.font.color.rgb = color
        s.font.bold = True
        s.paragraph_format.space_before = Pt(before)
        s.paragraph_format.space_after = Pt(after)
        s.paragraph_format.keep_with_next = True


def add_header_footer(doc: Document) -> None:
    section = doc.sections[0]
    header = section.header
    p = header.paragraphs[0]
    p.text = "PPI-Single 药学服务闭环实施方案"
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    for run in p.runs:
        run.font.size = Pt(9)
        run.font.color.rgb = MUTED
        run.font.name = "Calibri"
        run._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")

    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("南充市中心医院药学 AI 工作平台 · 内部实施与验收草案")
    r.font.size = Pt(8.5)
    r.font.color.rgb = MUTED
    r.font.name = "Calibri"
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")


def build_doc() -> None:
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Inches(1)
    section.bottom_margin = Inches(1)
    section.left_margin = Inches(1)
    section.right_margin = Inches(1)
    set_styles(doc)
    add_header_footer(doc)

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.LEFT
    title.paragraph_format.space_after = Pt(3)
    r = title.add_run("PPI-Single 药学服务闭环实施方案")
    r.font.size = Pt(24)
    r.font.bold = True
    r.font.color.rgb = RGBColor(11, 37, 69)
    r.font.name = "Calibri"
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")

    subtitle = doc.add_paragraph()
    subtitle.paragraph_format.space_after = Pt(12)
    r = subtitle.add_run("面向 AI 主动提醒、药师服务留痕、医保检查证据与 mock-HIS 准生产验证")
    r.font.size = Pt(12)
    r.font.color.rgb = MUTED
    r.font.name = "Calibri"
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")

    add_table(
        doc,
        ["项目", "内容"],
        [
            ["适用系统", "院内 AI 药师工作平台 agent-inpatient"],
            ["本期主线", "PPI-Single 外部 Skill 主动提醒与药学服务闭环"],
            ["准生产 HIS", "项目内置 mock-HIS；真实 HIS 暂未接入时用于流程、字段、留痕与验收"],
            ["固定患者", "测患003 / mock-his-dev:1003 / 重症医学科 ICU-05"],
            ["固定医嘱", "注射用泮托拉唑钠 40mg 静脉滴注 qd"],
            ["文档状态", "草案，供项目负责人审核后进入实施"],
        ],
        [3.2, 13.0],
    )

    add_callout(
        doc,
        "核心结论",
        "本期交付不是简单证明接口可调用，而是交付一条页面可点击、数据可落库、刷新不丢、详情可追溯、医保检查可解释的 PPI 药学服务闭环。AI/Skill 输出只能作为辅助证据，收费依据必须建立在药师服务记录、政策规则命中、HIS 计费回执和审计证据链之上。",
        PALE_GREEN,
    )

    doc.add_heading("1. 背景与目标", level=1)
    add_para(
        doc,
        "医院侧关注的核心问题不是 AI 是否能够生成一段点评文字，而是药学服务是否真实发生、是否有明确临床必要性、是否由合格药师完成、是否按本地医疗服务价格项目收费，以及医保/物价检查时是否能够完整追溯。",
    )
    add_para(
        doc,
        "因此本阶段以 PPI-Single 点评为唯一外部 Skill 主线，使用 mock-HIS 作为准生产 HIS，验证完整闭环：mock-HIS 数据接入、AI 主动提醒、药师审核留痕、药学服务记录、服务费生成、HIS 计费推送、证据链归档与审计追溯。",
    )

    doc.add_heading("1.1 实施目标", level=2)
    for item in [
        "让系统主动发现 PPI 相关用药风险，生成药师待办，而不是要求药师手动翻患者和医嘱。",
        "让药师在页面上能够真实点击完成处理：查看提醒、运行 Skill、审核、生成服务记录、生成费用、推送 HIS、查看证据链。",
        "让每一笔药学服务费都能反查到患者、医嘱、AI 提醒、Skill 结果、药师服务、政策规则、HIS 收费和审计日志。",
        "让自动化冒烟测试、数据断言和 E2E 测试覆盖完整主线，避免上线后由用户手工发现空白页、假按钮和状态丢失。",
    ]:
        add_bullet(doc, item)

    doc.add_heading("1.2 非目标与边界", level=2)
    add_table(
        doc,
        ["边界项", "本期处理方式"],
        [
            ["真实 HIS 接入", "暂不接真实医院 HIS；先用 mock-HIS 验证业务流程、字段契约、页面交互和留痕链路。"],
            ["抗菌药 Skill", "本期不作为外部 Skill 主线。抗菌药可作为后续扩展或院内规则智能体，不在本期演示口径中混用。"],
            ["AI 自动收费", "禁止。AI/Skill 只产生辅助证据，必须经药师审核并生成服务记录后，才允许进入服务费候选。"],
            ["医保直接报销承诺", "不承诺系统直接完成报销。系统生成收费与医保检查证据，最终报销/支付由 HIS 和医保结算系统按当地政策执行。"],
        ],
        [4.0, 12.2],
    )

    doc.add_heading("2. 业务主线：AI 主动提醒药师", level=1)
    add_para(
        doc,
        "正确的药师工作方式应当是系统主动推送风险，而不是药师每天人工检索患者。系统应监听 HIS/CDR 中的医嘱、诊断、检验和病程变化，识别 PPI 用药场景，自动生成待办、消息提醒和患者风险角标。",
    )
    add_callout(
        doc,
        "主线流程",
        "mock-HIS 同步数据 → CDR 标准化 → 系统识别 PPI 医嘱 → AI 主动生成 PPI 点评待办 → 药师点击待办 → 调用 PPI-Single Skill → 药师审核 → 生成药学服务记录 → 生成服务费候选 → 推送 mock-HIS → 归档证据链。",
        LIGHT_BLUE,
    )

    doc.add_heading("2.1 固定患者与场景", level=2)
    add_table(
        doc,
        ["字段", "内容"],
        [
            ["患者", "测患003"],
            ["MRN", "mock-his-dev:1003"],
            ["科室 / 床位", "重症医学科 / ICU-05"],
            ["诊断", "急性呼吸窘迫综合征（ARDS）、重症社区获得性肺炎、急性肾损伤（AKI III 期）、感染性休克"],
            ["PPI 医嘱", "注射用泮托拉唑钠 40mg 静脉滴注 qd"],
            ["触发理由", "ICU 长期住院 + 静脉 PPI 长期使用 + 重症感染与 AKI 背景，需要药师评估继续使用必要性、疗程与给药途径。"],
        ],
        [3.3, 12.9],
    )

    doc.add_heading("2.2 主动提醒触发规则", level=2)
    add_table(
        doc,
        ["规则", "触发条件", "页面体现"],
        [
            ["PPI 新医嘱", "新增或更新泮托拉唑、奥美拉唑、艾司奥美拉唑等 PPI 医嘱。", "生成 PPI 点评待办，医嘱列表高亮。"],
            ["长期静脉使用", "静脉 PPI 使用超过配置阈值，且未见明确停药/转口服计划。", "提醒文案显示用药天数和给药途径。"],
            ["ICU 应激预防", "患者处于 ICU、机械通气、感染性休克等高风险场景。", "提醒药师评估适应证是否仍存在。"],
            ["适应证不清", "诊断/病程中缺少明确胃肠道风险或应激性溃疡预防依据。", "建议运行 PPI-Single 点评并人工复核。"],
            ["可转口服", "病情稳定或可经口时仍使用静脉 PPI。", "提示药师评估改口服或停药。"],
        ],
        [3.2, 7.0, 6.0],
    )

    doc.add_heading("2.3 药师可见提醒形态", level=2)
    for item in [
        "工作台待办：显示“PPI 点评 / 测患003 / ICU-05 / 注射用泮托拉唑钠 / AI 主动提醒”。",
        "消息中心：出现“测患003 存在 PPI 点评任务，请处理”。",
        "患者详情：顶部风险角标、医嘱列表 PPI 高亮、点评核心 Tab 显示触发原因。",
        "任务详情：展示患者核心信息、PPI 医嘱、用药天数、诊断、关键病程、关键检验和 Skill 调用状态。",
    ]:
        add_bullet(doc, item)

    doc.add_heading("3. 页面可点击闭环", level=1)
    add_para(
        doc,
        "本期验收以页面真实可用为准。接口返回 200 只是底线；药师必须能够通过页面完成完整处理，并且所有状态刷新后仍然保留。",
    )
    add_table(
        doc,
        ["页面", "必须可用的动作", "验收点"],
        [
            ["工作台", "查看 PPI 主动提醒，点击进入处理。", "待办真实存在，患者/床位/触发医嘱完整。"],
            ["PPI 待办详情", "运行 Skill、查看请求、查看返回、填写审核意见、通过/退改/驳回。", "点击后落库，刷新状态不丢。"],
            ["Skill 详情", "查看接口文档、schema、调用示例、执行测试。", "测试按钮真实调用，失败显示原因。"],
            ["Skill 调用详情", "查看请求 JSON、响应 JSON、外部 run id、耗时、错误/重试。", "不是只显示成功 toast。"],
            ["药学服务记录", "查看药师签名、服务内容、建议和临床依据。", "记录可反查患者、医嘱、Skill 调用和审核。"],
            ["服务费详情", "查看政策命中、金额、封顶、证据链、HIS 推送。", "不能由 AI 直接收费，必须有药师服务记录。"],
            ["HIS 推送详情", "查看请求、响应、收费号、状态、重试。", "mock-HIS 回执可追溯。"],
            ["证据链", "按时间线查看全部节点。", "每个节点可展开摘要或 JSON。"],
            ["审计日志", "查询本次操作。", "关键动作均有操作人、时间、结果。"],
        ],
        [3.2, 7.0, 6.0],
    )

    doc.add_heading("3.1 禁止假功能", level=2)
    add_callout(
        doc,
        "处理原则",
        "能用就展示；暂不实现就隐藏；依赖医院接口就禁用并说明缺哪个接口。禁止出现看起来可点击但只弹 mock toast、不落库、不改变状态的按钮。",
        PALE_RED,
    )
    for item in [
        "禁止 message.success('mock')、message.info('mock') 作为业务动作。",
        "禁止点击查看无反应或打开空白详情页。",
        "禁止关键字段显示 Invalid Date、空白、无意义 0 或占位横线。",
        "禁止操作成功后刷新页面状态丢失。",
        "禁止用前端 mock 假数据掩盖后端 404 或真实错误。",
    ]:
        add_bullet(doc, item)

    doc.add_heading("4. 医保检查收费证据包", level=1)
    add_para(
        doc,
        "医保检查时，医院需要证明一笔药学服务费“该收、收得对、收得有证据”。因此系统应为每一笔服务费生成单次收费证据包，并支持按患者、药师、项目、日期导出。",
    )
    add_callout(
        doc,
        "证据关系",
        "AI/Skill 输出 = 药师服务的辅助证据；药师审核 + 药学服务记录 = 服务真实发生的核心证据；政策规则命中 + HIS 收费回执 = 收费合规证据；审计日志 + 证据链 = 医保检查追溯证据。",
        PALE_YELLOW,
    )

    doc.add_heading("4.1 单次收费证据包内容", level=2)
    add_table(
        doc,
        ["证据类别", "应包含字段", "用途"],
        [
            ["政策依据", "政策文件、地区、项目编码、项目名称、单价、单位、医院等级、医保类别、生效日期、封顶规则。", "证明收费项目选择正确。"],
            ["患者与就诊依据", "姓名、MRN、住院号、科室、床位、入院时间、诊断、关键病程、关键检验、当前医嘱。", "证明服务对象与临床背景真实存在。"],
            ["AI 主动提醒", "触发时间、触发规则、触发医嘱、用药天数、风险等级、待办编号。", "证明系统为什么提醒药师介入。"],
            ["Skill 调用证据", "Skill 名称、版本、external run id、请求 JSON、响应 JSON、状态、耗时、错误/重试记录。", "证明辅助点评过程可追溯。"],
            ["药师服务记录", "药师姓名、职称、科室、服务时间、审核意见、服务内容、电子签名。", "证明药学服务真实由药师完成。"],
            ["临床闭环", "医生采纳情况、医嘱调整、病程/药学记录写入、后续监测建议。", "证明服务产生临床影响或形成闭环。"],
            ["收费规则计算", "命中项目、金额、是否超封顶、是否同日重复、是否具备服务记录。", "证明金额和规则计算合规。"],
            ["HIS 计费证据", "推送请求、响应、HIS 收费号、状态、失败/重试、对账状态。", "证明费用进入院内收费链路。"],
            ["审计日志", "登录、查看患者、运行 Skill、审核、生成记录、生成费用、推送 HIS、导出证据。", "证明全流程操作可追溯。"],
        ],
        [3.2, 9.3, 3.7],
    )

    doc.add_heading("4.2 医保检查问题与系统回答", level=2)
    add_table(
        doc,
        ["医保检查问题", "系统应提供的回答", "对应证据"],
        [
            ["这项服务真实发生了吗？", "是，药师在指定时间完成 PPI 点评并签名。", "药师服务记录、签名、审计日志。"],
            ["为什么需要药师介入？", "系统识别到 ICU 患者长期静脉 PPI 使用，触发主动提醒。", "触发规则、PPI 医嘱、诊断、病程、检验。"],
            ["是不是 AI 自动跑一下就收费？", "不是。费用生成前必须有药师审核和正式服务记录。", "审核记录、服务记录、操作日志。"],
            ["收费项目用得对不对？", "按南充政策规则命中住院诊查费（临床药学）或对应药学服务项目。", "政策规则、项目编码、命中说明。"],
            ["有没有重复收费或超封顶？", "系统按同日、同住院周期和政策封顶规则校验。", "收费规则计算、拦截记录、历史收费台账。"],
            ["药师是否有资质？", "审核人绑定药师身份、职称、科室和权限。", "用户档案、职称、签名记录。"],
            ["HIS 是否真实收费？", "收费推送到 HIS 并获得回执。", "HIS 收费号、推送报文、响应报文。"],
            ["后续能不能追溯？", "每个环节均有证据链节点和审计日志。", "证据链、audit log、hash 快照。"],
        ],
        [4.2, 7.5, 4.5],
    )

    doc.add_heading("4.3 批量管理与上报证据", level=2)
    for item in [
        "药学服务费台账：按患者、药师、项目、金额、HIS 状态、医保状态查询。",
        "PPI 点评服务台账：统计触发数、运行数、药师审核数、通过/退改/驳回数。",
        "药师工作量统计：按人、科室、日期、服务类型统计。",
        "收费合规统计：封顶拦截、重复收费拦截、规则未命中、医保支付待确认。",
        "质量与价值统计：干预采纳率、服务记录完整率、问题发现率、PPI 停用/改口服建议数。",
        "季度监测报表：服务量、安全性、经济性指标，为医保/物价科检查和院内管理提供依据。",
    ]:
        add_bullet(doc, item)

    doc.add_heading("5. 系统实施范围", level=1)
    add_table(
        doc,
        ["模块", "本期要完成的能力", "完成标准"],
        [
            ["mock-HIS / Connector", "稳定同步测患003相关患者、住院、诊断、医嘱、检验、病程、过敏史。", "同步日志和 CDR 覆盖断言通过。"],
            ["PPI 主动提醒", "基于 PPI 医嘱和临床背景自动生成待办。", "药师登录后无需搜索即可看到提醒。"],
            ["PPI-Single Skill", "配置真实 endpoint、schema、调用示例、测试按钮和调用历史。", "真实调用或明确失败；请求/响应可查看。"],
            ["药师审核", "支持通过、退改、驳回和审核意见。", "动作落库，刷新不丢。"],
            ["药学服务记录", "由审核动作生成正式服务记录。", "记录关联患者、医嘱、Skill、药师签名。"],
            ["服务费规则", "配置南充住院临床药学相关规则和封顶逻辑。", "能解释为什么能收费/不能收费。"],
            ["HIS 推送", "用 mock-HIS 模拟计费回执。", "推送详情可查看请求、响应、收费号。"],
            ["证据链与审计", "串联全流程节点和操作日志。", "服务费详情可一键进入证据链。"],
        ],
        [3.2, 8.2, 4.8],
    )

    doc.add_heading("6. 数据与留痕设计", level=1)
    add_para(
        doc,
        "生产可用的关键不是数据表是否存在，而是每个用户动作、系统判断和外部调用能否从页面追溯到落库记录。以下为本期必须保留的核心关联关系。",
    )
    add_table(
        doc,
        ["对象", "必须关联到", "说明"],
        [
            ["PPI 待办", "患者、住院、医嘱、触发规则、创建时间、状态。", "工作台入口和提醒依据。"],
            ["Skill 调用", "Skill、患者、医嘱、待办、请求 JSON、响应 JSON、状态。", "外部点评过程证据。"],
            ["药师审核", "待办、Skill 调用、药师、审核动作、意见、签名时间。", "服务真实发生核心证据。"],
            ["药学服务记录", "患者、医嘱、审核、药师、服务内容、临床依据。", "收费前置证据。"],
            ["服务费记录", "服务记录、政策规则、金额、封顶校验、状态。", "费用依据。"],
            ["HIS 推送", "服务费、请求报文、响应报文、收费号、状态。", "院内收费链路证据。"],
            ["证据链节点", "上述每一步的快照与 hash。", "防篡改与复核。"],
            ["审计日志", "操作人、动作、资源、结果、时间。", "合规追踪。"],
        ],
        [3.3, 7.7, 5.2],
    )

    doc.add_heading("7. 冒烟测试与 E2E 测试方案", level=1)
    add_para(
        doc,
        "测试必须覆盖真实页面点击，而不是只调用 API。QA 目标是把“空白页、假按钮、状态丢失、详情无数据、Invalid Date”等用户可见问题提前拦截。",
    )

    doc.add_heading("7.1 冒烟测试：qa-checks/qa-ppi-smoke.py", level=2)
    add_table(
        doc,
        ["检查类别", "检查项"],
        [
            ["服务健康", "frontend、business-app、ai-engine、postgres、mock-HIS 均可访问。"],
            ["患者数据", "测患003存在；有住院记录、诊断、泮托拉唑医嘱、病程、检验、过敏史。"],
            ["Skill 配置", "ppi_single.v1 存在；endpoint、input schema、output schema 非空；status = active。"],
            ["主线入口", "工作台、患者详情、Skill 详情、服务费页面、HIS 推送监控、审计日志可打开。"],
            ["禁止项", "主线页面无 Invalid Date、空白报告、mock 成功提示、关键字段占位。"],
        ],
        [4.0, 12.2],
    )

    doc.add_heading("7.2 E2E 测试：qa-e2e/test_21_ppi_active_alert_flow.py", level=2)
    for i, item in enumerate(
        [
            "登录系统。",
            "进入工作台，验证存在测患003的 PPI 主动提醒。",
            "点击 PPI 待办，验证患者、诊断、PPI 医嘱、触发原因。",
            "点击运行 PPI-Single，验证出现 Skill 调用记录。",
            "打开 Skill 调用详情，验证请求 JSON、响应 JSON、状态和外部 run id。",
            "填写药师审核意见并点击通过。",
            "刷新页面，确认审核状态仍为已通过。",
            "生成药学服务记录，验证服务记录详情可打开。",
            "生成服务费候选并确认，验证服务费列表出现记录。",
            "推送 mock-HIS，验证 HIS 推送详情存在请求、响应和状态。",
            "打开证据链，验证至少包含 HIS 原始数据、CDR、AI 提醒、Skill 调用、药师审核、服务记录、收费规则、HIS 推送、审计日志节点。",
            "打开审计日志，验证关键操作均有记录。",
        ],
        1,
    ):
        add_number(doc, item)

    doc.add_heading("7.3 QA 闸门", level=2)
    add_callout(
        doc,
        "交付前必须全绿",
        "cd frontend && npm run build\n./qa-full.sh\npytest qa-e2e/test_21_ppi_active_alert_flow.py",
        LIGHT_GRAY,
    )
    for item in [
        "页面扫描 0 报错。",
        "详情页扫描 0 空白。",
        "PPI 数据断言 0 失败。",
        "主线按钮全部真实落库或明确禁用。",
        "刷新后待办、审核、服务记录、服务费、HIS 推送状态不丢。",
    ]:
        add_bullet(doc, item)

    doc.add_heading("8. 实施里程碑", level=1)
    add_table(
        doc,
        ["阶段", "任务", "验收"],
        [
            ["M1 数据固化", "固定测患003，补齐 PPI 主线所需字段和自动计算用药天数。", "冒烟测试中患者数据全部通过。"],
            ["M2 主动提醒", "生成 PPI 待办、消息提醒和患者风险角标。", "药师登录后可直接处理，不需搜索患者。"],
            ["M3 Skill 闭环", "PPI-Single 测试、运行、调用详情和失败重试。", "请求/响应可追溯，失败原因可见。"],
            ["M4 药师服务", "审核动作、签名、药学服务记录。", "刷新不丢，服务记录可打开。"],
            ["M5 收费与 HIS", "服务费候选、政策命中、mock-HIS 推送。", "服务费详情和 HIS 推送详情完整。"],
            ["M6 证据与审计", "证据链节点、审计日志、证据包导出。", "能回答医保检查问题。"],
            ["M7 自动化验收", "smoke、data assertions、E2E、qa-full 接入。", "全部测试全绿。"],
        ],
        [2.7, 9.0, 4.5],
    )

    doc.add_heading("9. 最终交付物", level=1)
    add_table(
        doc,
        ["交付物", "内容", "验收方式"],
        [
            ["可运行系统", "PPI 主动提醒闭环在页面上完整可点击。", "现场按 E2E 路径操作一遍。"],
            ["固定演示数据", "测患003、PPI 医嘱、诊断、检验、病程、Skill 和服务费规则。", "数据断言通过。"],
            ["收费证据包", "政策、患者、AI 提醒、Skill、药师服务、收费规则、HIS 回执、审计日志。", "单笔服务费可导出并可追溯。"],
            ["自动化测试", "冒烟测试、数据断言、E2E、qa-full 集成。", "全部全绿。"],
            ["实施说明", "页面点击路径、业务规则、证据字段、真实 HIS 替换清单。", "项目负责人审核通过。"],
            ["真实 HIS 联调清单", "医院需提供的患者、住院、医嘱、检验、病程、药师、计费、SSO/签名接口。", "后续联调逐项确认。"],
        ],
        [3.2, 8.2, 4.8],
    )

    doc.add_heading("10. 真实 HIS 替换清单", level=1)
    add_para(
        doc,
        "mock-HIS 的价值在于先把业务闭环、字段契约、页面交互和留痕证据验证清楚。医院开放测试库后，替换数据源但保留后续 PPI 主动提醒、药师审核、服务费和证据链流程。",
    )
    add_table(
        doc,
        ["医院需提供", "用途"],
        [
            ["患者主索引接口", "建立 patientId、MRN、身份证/就诊卡等身份映射。"],
            ["住院记录接口", "获取住院号、科室、床位、入出院时间。"],
            ["诊断接口", "获取 ICD 与诊断名称，用于 PPI 适应证判断。"],
            ["医嘱接口", "获取 PPI 医嘱、剂量、频次、途径、开始/停止时间。"],
            ["检验接口", "获取肌酐、血红蛋白、白蛋白、感染指标等临床依据。"],
            ["病程/病历接口", "获取 ICU、机械通气、出血风险、停药/转口服计划等文本依据。"],
            ["药师账号/职称接口", "证明服务由有资质药师完成。"],
            ["HIS 计费接口", "推送药学服务费并获得 HIS 收费号。"],
            ["医保结算状态回传", "确认自费/医保支付/待确认状态。"],
            ["院内 SSO / 电子签名接口", "完成身份认证与电子签名合规。"],
        ],
        [5.0, 11.2],
    )

    doc.add_heading("11. 政策与资料依据", level=1)
    add_para(
        doc,
        "本方案的合规设计参考了南充、济南、上海等地药学服务价格项目文件和药学服务收费监管口径。后续实施时，应以医院所在地医保/物价部门正式文件和医院内部收费目录为最终配置依据。", 
    )
    for item in [
        "南医保〔2025〕23号：南充市医疗保障局关于公布“药学门诊诊查费”等新增医疗服务项目价格的通知。",
        "济医保发〔2024〕7号：济南市医疗保障局关于新增药学类医疗服务项目价格的通知。",
        "沪医保价采发〔2026〕2号：关于本市试行门诊诊查费（药学门诊）医疗服务价格项目的通知。",
        "湖南省医疗保障局关于新增和修订药学类医疗服务价格项目的通知：强调不得虚构服务、不得将药学服务异化为人头费或门槛费。",
    ]:
        add_bullet(doc, item)

    doc.add_heading("12. 审核结论模板", level=1)
    add_callout(
        doc,
        "建议审核口径",
        "本方案满足“AI 主动提醒、药师专业确认、服务记录留痕、政策规则计费、HIS 推送回执、证据链追溯”的准生产闭环要求。待 PPI 主线页面、自动化测试和证据包导出完成后，可用于医院演示与真实 HIS 接入前联调。",
        PALE_GREEN,
    )

    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUT)


if __name__ == "__main__":
    build_doc()
    print(OUT.resolve())
