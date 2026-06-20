package cn.chocwell.inpatient.report.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.report.dto.*;
import cn.chocwell.inpatient.report.entity.Report;
import cn.chocwell.inpatient.report.mapper.ReportMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;

@Service
public class ReportService {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(ReportService.class);

    private final ReportMapper mapper;
    private final ReportSectionService sectionService;
    private final ReportAuditService auditService;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    // 简单顺序号生成（同 JVM 同月唯一够用，集群一致需走 DB sequence；首版可接受）
    private final AtomicLong seq = new AtomicLong(0);

    public ReportService(ReportMapper mapper,
                         ReportSectionService sectionService,
                         ReportAuditService auditService,
                         org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.mapper = mapper;
        this.sectionService = sectionService;
        this.auditService = auditService;
        this.jdbc = jdbc;
    }

    public PageResult<ReportDto> page(long page, long size, String type, String status,
                                      Long deptId, Long patientId, Long cohortId, String q) {
        Page<LinkedHashMap<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectReportPage(p, type, status, deptId, patientId, cohortId, q);
        List<ReportDto> items = res.getRecords().stream().map(this::rowToDto).collect(Collectors.toList());

        // 注入 "群组执行报告"虚拟条目 — 来自 cohort_run（仅 status=completed 的）
        // 这样 /reports 页面不会漏掉真实运行的批次报告
        // 只在第 1 页 + 无 type 筛选 + 无 patientId 筛选时注入（避免分页错乱）
        if (page <= 1 && (type == null || type.isBlank() || "群组执行".equals(type)) && patientId == null) {
            try {
                List<Map<String, Object>> runs = jdbc.queryForList(
                    cohortRunReportSelect() +
                    (cohortId != null ? "WHERE cr.cohort_id = ? " : "") +
                    "ORDER BY cr.triggered_at DESC LIMIT 100",
                    cohortId != null ? new Object[]{cohortId} : new Object[]{});
                for (Map<String, Object> r : runs) {
                    ReportDto d = cohortRunToReportDto(r);
                    if (status != null && !status.isBlank() && !status.equals(d.getStatus())) continue;

                    String cohortName = (String) r.get("cohortName");
                    String agentName = (String) r.get("agentName");
                    // 关键字搜索过滤
                    if (q != null && !q.isBlank()) {
                        String hay = (d.getTitle() + " " + d.getReportNo() + " " + (cohortName == null ? "" : cohortName) + " " + (agentName == null ? "" : agentName)).toLowerCase();
                        if (!hay.contains(q.toLowerCase())) continue;
                    }
                    items.add(0, d);  // 真实批次置顶
                }
            } catch (Exception e) {
                log.warn("inject cohort_run into report list failed: {}", e.getMessage());
            }
        }

        return PageResult.of(items, items.size(), res.getCurrent(), res.getSize());
    }

    private static Long asLong(Object o) { return o == null ? null : ((Number) o).longValue(); }
    private static Integer asInt(Object o) { return o == null ? null : ((Number) o).intValue(); }
    private static Long cohortReportId(Object runId) {
        Long id = asLong(runId);
        return id == null ? null : -Math.abs(id);
    }
    private static Long cohortRunId(Long reportId) {
        return reportId == null ? null : Math.abs(reportId);
    }
    private static OffsetDateTime asOdt(Object o) {
        if (o == null) return null;
        if (o instanceof OffsetDateTime t) return t;
        if (o instanceof java.sql.Timestamp ts) return ts.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (o instanceof java.util.Date d) return d.toInstant().atOffset(java.time.ZoneOffset.UTC);
        return null;
    }

    public ReportDto detail(Long id) {
        Report r = mapper.selectById(id);
        if (r != null) {
            ReportDto d = entityToDto(r);
            attachStoredOrDefaultSections(d, r.getId());
            return d;
        }
        if (id != null && id < 0) {
            ReportDto cohortRunReport = cohortRunDetail(id);
            if (cohortRunReport != null) {
                return cohortRunReport;
            }
        }
        throw new BusinessException(ErrorCode.NOT_FOUND);
    }

    @Transactional
    public ReportDto create(ReportCreateRequest req) {
        if (req == null || req.getTitle() == null || req.getType() == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "title / type 必填");
        }
        Report e = new Report();
        e.setReportNo(genReportNo());
        e.setTitle(req.getTitle());
        e.setType(req.getType());
        e.setVersion(req.getVersion() == null ? "v1.0" : req.getVersion());
        e.setAgentId(req.getAgentId());
        e.setAgentName(req.getAgentName());
        e.setPatientId(req.getPatientId());
        e.setPatientName(req.getPatientName());
        e.setEncounterId(req.getEncounterId());
        e.setCohortId(req.getCohortId());
        e.setCohortName(req.getCohortName());
        e.setDeptId(req.getDeptId());
        e.setDeptName(req.getDeptName());
        e.setSummary(req.getSummary());
        e.setStatus("draft");
        e.setExtensionJson("{}");
        var u = CurrentUserHolder.get();
        if (u != null) {
            e.setCreatorId(u.getId());
            e.setCreatorName(u.getDisplayName());
        }
        e.setOrgId(1L);
        mapper.insertWithJson(e);

        if (req.getSections() != null) {
            sectionService.replace(e.getId(), req.getSections());
        }
        auditService.record(e.getId(), "created", null);
        return entityToDto(e);
    }

    @Transactional
    public ReportDto update(Long id, ReportUpdateRequest req) {
        Report r = requireExisting(id);
        if (!"draft".equals(r.getStatus()) && !"rejected".equals(r.getStatus())) {
            throw new BusinessException(ErrorCode.VALIDATION, "仅 draft/rejected 可编辑");
        }
        if (req.getTitle() != null) r.setTitle(req.getTitle());
        if (req.getSummary() != null) r.setSummary(req.getSummary());
        if (req.getVersion() != null) r.setVersion(req.getVersion());
        if (req.getDeptName() != null) r.setDeptName(req.getDeptName());
        if (req.getDeptId() != null) r.setDeptId(req.getDeptId());
        r.setUpdatedAt(OffsetDateTime.now());
        mapper.updateById(r);
        return entityToDto(r);
    }

    @Transactional
    public void delete(Long id) {
        if (mapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        mapper.deleteById(id);
    }

    // --- 状态机动作 ---

    @Transactional
    public ReportDto submit(Long id, ReportStatusTransitionRequest req) {
        return transition(id, "submit", req);
    }

    @Transactional
    public ReportDto approve(Long id, ReportStatusTransitionRequest req) {
        return transition(id, "approve", req);
    }

    @Transactional
    public ReportDto reject(Long id, ReportStatusTransitionRequest req) {
        if (req == null || req.getComment() == null || req.getComment().isBlank()) {
            throw new BusinessException(ErrorCode.VALIDATION, "退回必须填写 comment");
        }
        return transition(id, "reject", req);
    }

    @Transactional
    public ReportDto publish(Long id, ReportStatusTransitionRequest req) {
        return transition(id, "publish", req);
    }

    @Transactional
    public ReportDto archive(Long id, ReportStatusTransitionRequest req) {
        return transition(id, "archive", req);
    }

    private ReportDto transition(Long id, String action, ReportStatusTransitionRequest req) {
        Report r = requireExisting(id);
        String to = ReportStateMachine.validateTransition(r.getStatus(), action);
        r.setStatus(to);
        OffsetDateTime now = OffsetDateTime.now();
        var u = CurrentUserHolder.get();
        switch (action) {
            case "submit"  -> r.setSubmittedAt(now);
            case "approve" -> {
                r.setReviewedAt(now);
                if (u != null) {
                    r.setReviewerId(u.getId());
                    r.setReviewerName(u.getDisplayName());
                }
            }
            case "reject" -> {
                r.setReviewedAt(now);
                if (u != null) {
                    r.setReviewerId(u.getId());
                    r.setReviewerName(u.getDisplayName());
                }
            }
            case "publish" -> {
                r.setPublishedAt(now);
                if (u != null) {
                    r.setPublisherId(u.getId());
                    r.setPublisherName(u.getDisplayName());
                }
            }
            case "archive" -> r.setArchivedAt(now);
            default -> {}
        }
        r.setUpdatedAt(OffsetDateTime.now());
        mapper.updateById(r);
        auditService.record(id, mapActionForAudit(action), req == null ? null : req.getComment());
        return entityToDto(r);
    }

    private static String mapActionForAudit(String action) {
        return switch (action) {
            case "submit" -> "submitted";
            case "approve" -> "approved";
            case "reject" -> "rejected";
            case "publish" -> "published";
            case "archive" -> "archived";
            case "revise" -> "revised";
            default -> action;
        };
    }

    @Transactional
    public Map<String, Object> export(Long id, String format) {
        requireExisting(id);
        throw new BusinessException(ErrorCode.BUSINESS, "真实报告导出服务尚未接入，不能标记为已排队");
    }

    private Report requireExisting(Long id) {
        Report r = mapper.selectById(id);
        if (r == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return r;
    }

    private String genReportNo() {
        String ym = OffsetDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMM"));
        long n = seq.incrementAndGet();
        return String.format("RPT-%s-%06d", ym, n);
    }

    // ---- mapping ----

    private ReportDto entityToDto(Report r) {
        ReportDto d = new ReportDto();
        d.setId(r.getId());
        d.setReportNo(r.getReportNo());
        d.setTitle(r.getTitle());
        d.setType(r.getType());
        d.setVersion(r.getVersion());
        d.setAgentId(r.getAgentId());
        d.setAgentName(r.getAgentName());
        d.setPatientId(r.getPatientId());
        d.setPatientName(r.getPatientName());
        d.setCohortId(r.getCohortId());
        d.setCohortName(r.getCohortName());
        d.setDeptId(r.getDeptId());
        d.setDeptName(r.getDeptName());
        d.setCreatorId(r.getCreatorId());
        d.setCreatorName(r.getCreatorName());
        d.setReviewerName(r.getReviewerName());
        d.setReviewedAt(r.getReviewedAt());
        d.setPublisherName(r.getPublisherName());
        d.setStatus(r.getStatus());
        d.setSummary(r.getSummary());
        d.setViewCount(r.getViewCount());
        d.setDownloadCount(r.getDownloadCount());
        d.setCreatedAt(r.getCreatedAt());
        d.setPublishedAt(r.getPublishedAt());
        return d;
    }

    private ReportDto cohortRunDetail(Long id) {
        Long runId = cohortRunId(id);
        if (runId == null) return null;
        List<Map<String, Object>> rows = jdbc.queryForList(
            cohortRunReportSelect() + "WHERE cr.id = ?",
            runId);
        if (rows.isEmpty()) return null;
        ReportDto d = cohortRunToReportDto(rows.get(0));
        attachCohortRunSections(d, rows.get(0));
        return d;
    }

    private ReportDto cohortRunToReportDto(Map<String, Object> r) {
        Object rid = r.get("id");
        String agentName = (String) r.get("agentName");
        String cohortName = (String) r.get("cohortName");
        Integer mt = firstInt(r, "totalCount", "membersTotal");
        Integer sc = firstInt(r, "doneCount", "successCount");
        Integer fc = firstInt(r, "batchFailedCount", "failedCount");
        Integer ac = firstInt(r, "batchAttentionCount", "attentionCount");
        String dtoStatus = deriveReportStatus(r, mt, sc, fc);

        ReportDto d = new ReportDto();
        d.setId(cohortReportId(rid));
        d.setReportNo("BATCH-" + rid);
        d.setTitle((cohortName != null ? cohortName : "群组") + " · " + (agentName != null ? agentName : "智能体") + " 执行报告");
        d.setType("群组执行");
        d.setVersion("v1.0");
        d.setAgentId(asLong(r.get("agentId")));
        d.setAgentName(agentName);
        d.setCohortId(asLong(r.get("cohortId")));
        d.setCohortName(cohortName);
        d.setStatus(dtoStatus);
        d.setCreatedAt(asOdt(r.get("triggeredAt")));
        d.setPublishedAt("published".equals(dtoStatus) ? asOdt(r.get("completedAt")) : null);
        d.setCreatorName(nvl((String) r.get("triggeredByName"), "系统"));
        d.setDeptName(nvl((String) r.get("deptName"), "—"));
        d.setSummary(String.format("共 %d 人 · 完成 %d / 失败 %d / 需关注 %d",
            mt == null ? 0 : mt, sc == null ? 0 : sc,
            fc == null ? 0 : fc, ac == null ? 0 : ac));
        d.setViewCount(0);
        d.setDownloadCount(0);
        return d;
    }

    private String cohortRunReportSelect() {
        return "SELECT cr.id, cr.cohort_id AS \"cohortId\", cr.agent_id AS \"agentId\", " +
            "       cr.triggered_at AS \"triggeredAt\", " +
            "       COALESCE(cr.completed_at, b.completed_at, bi.latest_finished_at, b.last_activity_at) AS \"completedAt\", " +
            "       cr.members_total AS \"membersTotal\", cr.success_count AS \"successCount\", " +
            "       cr.failed_count AS \"failedCount\", cr.attention_count AS \"attentionCount\", " +
            "       COALESCE(NULLIF(b.total_count, 0), bi.item_total_count) AS \"totalCount\", " +
            "       COALESCE(NULLIF(b.done_count, 0), bi.item_done_count) AS \"doneCount\", " +
            "       COALESCE(NULLIF(b.failed_count, 0), bi.item_failed_count) AS \"batchFailedCount\", " +
            "       COALESCE(NULLIF(b.attention_count, 0), NULLIF(b.accepted_count, 0), bi.item_attention_count) AS \"batchAttentionCount\", " +
            "       cr.status AS \"runStatus\", b.status AS \"batchStatus\", cr.execution_batch_id AS \"executionBatchId\", " +
            "       c.name AS \"cohortName\", COALESCE(a.name, b.agent_name) AS \"agentName\", COALESCE(a.category, b.agent_category) AS \"agentCategory\", " +
            "       COALESCE(u.display_name, u.username, b.creator_name) AS \"triggeredByName\", b.dept_name AS \"deptName\" " +
            "FROM cohort_run cr " +
            "LEFT JOIN wb_execution_batch b ON b.id = cr.execution_batch_id " +
            "LEFT JOIN ( " +
            "  SELECT batch_id, COUNT(*)::int AS item_total_count, " +
            "         SUM(CASE WHEN status IN ('done','attention') THEN 1 ELSE 0 END)::int AS item_done_count, " +
            "         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END)::int AS item_failed_count, " +
            "         SUM(CASE WHEN status = 'attention' THEN 1 ELSE 0 END)::int AS item_attention_count, " +
            "         MAX(finished_at) AS latest_finished_at " +
            "    FROM wb_execution_batch_item GROUP BY batch_id " +
            ") bi ON bi.batch_id = cr.execution_batch_id " +
            "LEFT JOIN cohort c ON c.id = cr.cohort_id " +
            "LEFT JOIN agent a ON a.id = cr.agent_id " +
            "LEFT JOIN iam_user u ON u.id = cr.triggered_by_id ";
    }

    private static Integer firstInt(Map<String, Object> row, String preferred, String fallback) {
        Integer a = asInt(row.get(preferred));
        return a == null ? asInt(row.get(fallback)) : a;
    }

    private static String deriveReportStatus(Map<String, Object> row, Integer total, Integer done, Integer failed) {
        String runStatus = (String) row.get("runStatus");
        String batchStatus = (String) row.get("batchStatus");
        if ("completed".equals(runStatus) || "partial".equals(runStatus) || "completed".equals(batchStatus)) return "published";
        if ("failed".equals(runStatus) || "cancelled".equals(runStatus) || "failed".equals(batchStatus)) return "archived";
        int t = total == null ? 0 : total;
        int d = done == null ? 0 : done;
        int f = failed == null ? 0 : failed;
        if (t > 0 && d + f >= t) return "published";
        return "pending_review";
    }

    private void attachStoredOrDefaultSections(ReportDto d, Long reportId) {
        List<Map<String, Object>> sections = new ArrayList<>();
        for (ReportSectionDto s : sectionService.list(reportId)) {
            sections.add(toReportSection(s.getTitle(), s.getContent()));
        }
        if (sections.isEmpty()) {
            sections = defaultReportSections(d);
        }
        d.setSections(sections);
        d.setAudit(defaultAudit(d));
        d.setReferences(defaultReferences(d));
    }

    private void attachCohortRunSections(ReportDto d, Map<String, Object> run) {
        List<Map<String, Object>> items = cohortRunItems(asLong(run.get("executionBatchId")));
        List<String> itemLines = new ArrayList<>();
        int generatedReviews = 0;
        for (Map<String, Object> item : items) {
            Integer created = asInt(item.get("createdReviewCount"));
            generatedReviews += created == null ? 0 : created;
            String risk = nvl((String) item.get("riskLevel"), "normal");
            String line = String.format("%s（%s，%s）- %s，风险 %s",
                nvl((String) item.get("patientName"), "未知患者"),
                nvl((String) item.get("mrn"), "无病案号"),
                nvl((String) item.get("deptName"), "未记录科室"),
                batchItemStatusLabel((String) item.get("status")),
                risk);
            if (created != null && created > 0) line += "，生成审方任务 " + created + " 条";
            String summary = summaryLine((String) item.get("summaryJson"));
            if (summary != null && !summary.isBlank()) line += "；" + summary;
            String err = (String) item.get("errorMessage");
            if (err != null && !err.isBlank()) line += "；错误：" + err;
            itemLines.add(line);
        }

        List<Map<String, Object>> sections = new ArrayList<>();
        sections.add(section("执行概览",
            text("本报告来自群组执行批次 " + d.getReportNo() + "，目标群组为「" + nvl(d.getCohortName(), "未命名群组") + "」，执行智能体为「" + nvl(d.getAgentName(), "未命名智能体") + "」。"),
            text("批次结果：" + nvl(d.getSummary(), "暂无汇总") + "。报告状态：" + reportStatusLabel(d.getStatus()) + "。")
        ));
        sections.add(section("患者执行明细",
            list(itemLines.isEmpty() ? List.of("暂无患者执行明细。") : itemLines)
        ));
        sections.add(section("药学产出",
            text(generatedReviews > 0
                ? "本批次共生成 " + generatedReviews + " 条药学审方/建议任务，可在工作台待办中继续处理。"
                : "本批次未生成新的药学审方任务，建议结合执行明细与患者档案复核。")
        ));
        d.setSections(sections);
        d.setAudit(defaultAudit(d));
        d.setReferences(List.of(
            reference("数据源", "cohort_run / wb_execution_batch", "批次执行汇总与患者执行明细"),
            reference("AI 模型", nvl(d.getAgentName(), "智能体"), "由院内智能体执行结果聚合生成")
        ));
    }

    private List<Map<String, Object>> cohortRunItems(Long batchId) {
        if (batchId == null) return Collections.emptyList();
        return jdbc.queryForList(
            "SELECT i.id, i.patient_id AS \"patientId\", p.name AS \"patientName\", p.mrn AS \"mrn\", " +
            "       i.status, i.error_message AS \"errorMessage\", COALESCE(px.risk_level, 'normal') AS \"riskLevel\", " +
            "       COALESCE(d.name, e.dept_name, '未记录科室') AS \"deptName\", " +
            "       (SELECT (output_json->>'llmContent') FROM agent_execution ae WHERE ae.id = i.execution_id LIMIT 1) AS \"llmContent\", " +
            "       (SELECT (output_json->>'createdReviewCount')::int FROM agent_execution ae WHERE ae.id = i.execution_id LIMIT 1) AS \"createdReviewCount\", " +
            "       (SELECT (output_json->'summary')::text FROM agent_execution ae WHERE ae.id = i.execution_id LIMIT 1) AS \"summaryJson\" " +
            "FROM wb_execution_batch_item i " +
            "LEFT JOIN cdr_patient p ON p.id = i.patient_id " +
            "LEFT JOIN cdr_patient_ext px ON px.patient_id = p.id " +
            "LEFT JOIN LATERAL (SELECT * FROM cdr_encounter ec WHERE ec.patient_id = p.id AND ec.deleted_at IS NULL " +
            "                   ORDER BY (ec.discharged_at IS NULL) DESC, ec.admitted_at DESC NULLS LAST LIMIT 1) e ON TRUE " +
            "LEFT JOIN iam_dept d ON d.id = e.current_dept_id " +
            "WHERE i.batch_id = ? ORDER BY p.name",
            batchId);
    }

    private Map<String, Object> toReportSection(String title, Object content) {
        if (content instanceof Map<?, ?> m && m.get("paragraphs") instanceof List<?>) {
            Map<String, Object> out = new LinkedHashMap<>();
            Object contentTitle = m.get("title");
            out.put("title", nvl(title, contentTitle == null ? "正文" : String.valueOf(contentTitle)));
            out.put("paragraphs", m.get("paragraphs"));
            return out;
        }
        return section(nvl(title, "正文"), text(content == null ? "暂无正文内容。" : String.valueOf(content)));
    }

    private List<Map<String, Object>> defaultReportSections(ReportDto d) {
        String target = d.getPatientName() != null ? "患者「" + d.getPatientName() + "」"
            : d.getCohortName() != null ? "群组「" + d.getCohortName() + "」" : "未指定对象";
        return List.of(
            section("报告概览",
                text("报告编号：" + nvl(d.getReportNo(), "—") + "；报告类型：" + nvl(d.getType(), "—") + "；关联对象：" + target + "。"),
                text("来源智能体：" + nvl(d.getAgentName(), "—") + "；当前状态：" + reportStatusLabel(d.getStatus()) + "。")
            ),
            section("报告摘要", text(nvl(d.getSummary(), "本报告暂无单独摘要，正文由报告元信息与后续审查记录组成。")))
        );
    }

    private List<Map<String, Object>> defaultAudit(ReportDto d) {
        return List.of(audit("创建", nvl(d.getCreatorName(), "系统"), d.getCreatedAt(), null));
    }

    private List<Map<String, Object>> defaultReferences(ReportDto d) {
        return List.of(reference("数据源", "院内报告系统", nvl(d.getReportNo(), "报告") + " 元数据"));
    }

    private static Map<String, Object> section(String title, Map<String, Object>... paragraphs) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("title", title);
        m.put("paragraphs", Arrays.asList(paragraphs));
        return m;
    }

    private static Map<String, Object> text(String text) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", "text");
        m.put("text", text);
        return m;
    }

    private static Map<String, Object> list(List<String> items) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", "list");
        m.put("items", items);
        return m;
    }

    private static Map<String, Object> audit(String action, String by, OffsetDateTime at, String comment) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("action", action);
        m.put("by", by);
        m.put("at", at);
        if (comment != null) m.put("comment", comment);
        return m;
    }

    private static Map<String, Object> reference(String type, String name, String detail) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", type);
        m.put("name", name);
        m.put("detail", detail);
        return m;
    }

    private String summaryLine(String summaryJson) {
        if (summaryJson == null || summaryJson.isBlank()) return null;
        try {
            var node = new com.fasterxml.jackson.databind.ObjectMapper().readTree(summaryJson);
            List<String> parts = new ArrayList<>();
            if (node.has("redFlags") && node.get("redFlags").isArray() && node.get("redFlags").size() > 0) {
                parts.add("风险点：" + node.get("redFlags").get(0).asText());
            }
            if (node.has("topRecs") && node.get("topRecs").isArray() && node.get("topRecs").size() > 0) {
                parts.add("建议：" + node.get("topRecs").get(0).asText());
            }
            return String.join("；", parts);
        } catch (Exception ignore) {
            return null;
        }
    }

    private static String reportStatusLabel(String status) {
        return switch (status == null ? "" : status) {
            case "published" -> "已发布";
            case "pending_review", "reviewing", "submitted" -> "待审/审核中";
            case "draft" -> "草稿";
            case "archived" -> "归档";
            default -> status;
        };
    }

    private static String batchItemStatusLabel(String status) {
        return switch (status == null ? "" : status) {
            case "done" -> "完成";
            case "failed" -> "失败";
            case "running" -> "执行中";
            case "pending" -> "待执行";
            case "skipped" -> "跳过";
            case "attention" -> "需关注";
            default -> status;
        };
    }

    private static String nvl(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private ReportDto rowToDto(LinkedHashMap<String, Object> row) {
        ReportDto d = new ReportDto();
        d.setId(asLong(row.get("id")));
        d.setReportNo((String) row.get("reportNo"));
        d.setTitle((String) row.get("title"));
        d.setType((String) row.get("type"));
        d.setVersion((String) row.get("version"));
        d.setAgentId(asLong(row.get("agentId")));
        d.setAgentName((String) row.get("agentName"));
        d.setPatientId(asLong(row.get("patientId")));
        d.setPatientName((String) row.get("patientName"));
        d.setCohortId(asLong(row.get("cohortId")));
        d.setCohortName((String) row.get("cohortName"));
        d.setDeptId(asLong(row.get("deptId")));
        d.setDeptName((String) row.get("deptName"));
        d.setCreatorId(asLong(row.get("creatorId")));
        d.setCreatorName((String) row.get("creatorName"));
        d.setReviewerName((String) row.get("reviewerName"));
        if (row.get("reviewedAt") instanceof OffsetDateTime t) d.setReviewedAt(t);
        d.setPublisherName((String) row.get("publisherName"));
        d.setStatus((String) row.get("status"));
        d.setSummary((String) row.get("summary"));
        d.setViewCount(asInt(row.get("viewCount")));
        d.setDownloadCount(asInt(row.get("downloadCount")));
        if (row.get("createdAt") instanceof OffsetDateTime t) d.setCreatedAt(t);
        if (row.get("publishedAt") instanceof OffsetDateTime t) d.setPublishedAt(t);
        return d;
    }

}
