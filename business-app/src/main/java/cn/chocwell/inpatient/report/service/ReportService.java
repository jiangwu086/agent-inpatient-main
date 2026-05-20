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

    private final ReportMapper mapper;
    private final ReportSectionService sectionService;
    private final ReportAuditService auditService;

    // 简单顺序号生成（同 JVM 同月唯一够用，集群一致需走 DB sequence；首版可接受）
    private final AtomicLong seq = new AtomicLong(0);

    public ReportService(ReportMapper mapper,
                         ReportSectionService sectionService,
                         ReportAuditService auditService) {
        this.mapper = mapper;
        this.sectionService = sectionService;
        this.auditService = auditService;
    }

    public PageResult<ReportDto> page(long page, long size, String type, String status,
                                      Long deptId, Long patientId, Long cohortId, String q) {
        Page<LinkedHashMap<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectReportPage(p, type, status, deptId, patientId, cohortId, q);
        List<ReportDto> items = res.getRecords().stream().map(this::rowToDto).collect(Collectors.toList());
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public ReportDto detail(Long id) {
        Report r = requireExisting(id);
        return entityToDto(r);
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
    public Map<String, Object> exportPlaceholder(Long id, String format) {
        Report r = requireExisting(id);
        mapper.incrementDownload(id);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("reportId", r.getId());
        m.put("reportNo", r.getReportNo());
        m.put("format", (format == null ? "pdf" : format));
        m.put("status", "queued");
        m.put("downloadUrl", null);
        return m;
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

    private static Long asLong(Object o) { return o == null ? null : ((Number) o).longValue(); }
    private static Integer asInt(Object o) { return o == null ? null : ((Number) o).intValue(); }
}
