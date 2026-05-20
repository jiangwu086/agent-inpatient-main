package cn.chocwell.inpatient.his.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.his.adapter.AdrSubmissionPayload;
import cn.chocwell.inpatient.his.adapter.INmpaConnector;
import cn.chocwell.inpatient.his.adapter.NmpaAckStatus;
import cn.chocwell.inpatient.his.adapter.NmpaSubmissionResult;
import cn.chocwell.inpatient.his.entity.AdrExternalSubmission;
import cn.chocwell.inpatient.his.mapper.AdrExternalSubmissionMapper;
import cn.chocwell.inpatient.workbench.entity.AdrReport;
import cn.chocwell.inpatient.workbench.mapper.AdrReportMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * ADR 上报国家系统（NMPA / 省药监）。
 */
@Service
public class AdrSubmissionService {
    private final AdrExternalSubmissionMapper submissionMapper;
    private final AdrReportMapper adrReportMapper;
    private final INmpaConnector nmpaConnector;
    private final ObjectMapper om;

    public AdrSubmissionService(AdrExternalSubmissionMapper submissionMapper,
                                AdrReportMapper adrReportMapper,
                                INmpaConnector nmpaConnector,
                                ObjectMapper om) {
        this.submissionMapper = submissionMapper;
        this.adrReportMapper = adrReportMapper;
        this.nmpaConnector = nmpaConnector;
        this.om = om;
    }

    @Transactional
    public AdrExternalSubmission submit(Long adrReportId, String targetSystem) {
        if (adrReportId == null) throw new BusinessException(ErrorCode.VALIDATION);
        if (targetSystem == null || !(targetSystem.equals("nmpa_national")
                || targetSystem.equals("prov_drug_admin")
                || targetSystem.equals("hospital_internal"))) {
            throw new BusinessException(ErrorCode.VALIDATION, "targetSystem 不支持");
        }
        AdrReport report = adrReportMapper.selectById(adrReportId);
        if (report == null) throw new BusinessException(ErrorCode.NOT_FOUND, "ADR 报告不存在");

        // 构造脱敏 payload
        Map<String, Object> src = buildPayloadFromReport(report);
        Map<String, Object> anonymized = AdrPayloadAnonymizer.anonymize(src);
        String payloadJson;
        try {
            payloadJson = om.writeValueAsString(anonymized);
        } catch (Exception e) {
            payloadJson = anonymized.toString();
        }

        AdrExternalSubmission s = new AdrExternalSubmission();
        s.setAdrReportId(adrReportId);
        s.setTargetSystem(targetSystem);
        s.setSubmissionPayload(payloadJson);
        s.setSubmissionAt(OffsetDateTime.now());
        s.setRetryCount(0);
        s.setOrgId(1L);
        submissionMapper.insertWithJson(s);

        // 调外部
        AdrSubmissionPayload p = new AdrSubmissionPayload();
        p.setAdrReportId(adrReportId);
        p.setTargetSystem(targetSystem);
        p.setPayloadJson(payloadJson);
        NmpaSubmissionResult r;
        try {
            r = nmpaConnector.submitAdr(p);
        } catch (Exception e) {
            r = new NmpaSubmissionResult();
            r.setSuccess(false);
            r.setErrorMessage(e.getMessage());
        }
        s.setExternalRefNo(r.getExternalRefNo());
        s.setAckStatus(r.isSuccess() ? r.getAckStatus() : null);
        s.setAckAt(OffsetDateTime.now());
        s.setAckMessage(r.getAckMessage());
        s.setAckPayload(r.getAckPayloadJson());
        submissionMapper.updateById(s);
        if (r.getAckPayloadJson() != null) {
            submissionMapper.updateAckPayload(s.getId(), r.getAckPayloadJson());
        }
        return s;
    }

    @Transactional
    public AdrExternalSubmission queryAck(Long submissionId) {
        AdrExternalSubmission s = submissionMapper.selectById(submissionId);
        if (s == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (s.getExternalRefNo() == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "外部参考号不存在");
        }
        NmpaAckStatus ack = nmpaConnector.queryStatus(s.getExternalRefNo());
        s.setAckStatus(ack.getAckStatus());
        s.setAckMessage(ack.getAckMessage());
        s.setAckAt(ack.getAckAt() == null ? OffsetDateTime.now() : ack.getAckAt());
        submissionMapper.updateById(s);
        return s;
    }

    @Transactional
    public AdrExternalSubmission withdraw(Long submissionId, String reason) {
        AdrExternalSubmission s = submissionMapper.selectById(submissionId);
        if (s == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        s.setWithdrawnAt(OffsetDateTime.now());
        s.setWithdrawnReason(reason);
        submissionMapper.updateById(s);
        return s;
    }

    @Transactional
    public AdrExternalSubmission resubmit(Long submissionId) {
        AdrExternalSubmission old = submissionMapper.selectById(submissionId);
        if (old == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return submit(old.getAdrReportId(), old.getTargetSystem());
    }

    public PageResult<Map<String, Object>> page(long page, long size, String target, String status) {
        QueryWrapper<AdrExternalSubmission> q = new QueryWrapper<>();
        if (target != null && !target.isBlank()) q.eq("target_system", target);
        if (status != null && !status.isBlank()) q.eq("ack_status", status);
        q.orderByDesc("created_at");
        Page<AdrExternalSubmission> p = new Page<>(page, Math.min(200, size));
        Page<AdrExternalSubmission> r = submissionMapper.selectPage(p, q);
        List<Map<String, Object>> items = r.getRecords().stream().map(this::toView).collect(Collectors.toList());
        return PageResult.of(items, r.getTotal(), r.getCurrent(), r.getSize());
    }

    public Map<String, Object> detail(Long id) {
        AdrExternalSubmission s = submissionMapper.selectById(id);
        if (s == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return toView(s);
    }

    private Map<String, Object> toView(AdrExternalSubmission s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", "ADR-" + s.getId());
        m.put("adrReportId", String.valueOf(s.getAdrReportId()));
        m.put("targetSystem", s.getTargetSystem());
        m.put("status", s.getAckStatus() == null ? "pending" : s.getAckStatus());
        m.put("submittedAt", s.getSubmissionAt());
        m.put("acceptedAt", s.getAckAt());
        m.put("receiptNo", s.getExternalRefNo());
        m.put("responseEcho", s.getAckMessage());
        m.put("payloadPreview", s.getSubmissionPayload());
        m.put("withdrawnAt", s.getWithdrawnAt());
        m.put("retryCount", s.getRetryCount());
        return m;
    }

    Map<String, Object> buildPayloadFromReport(AdrReport report) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("adrReportId", report.getId());
        m.put("patientId", report.getPatientId());
        m.put("drugName", report.getDrugName() != null ? report.getDrugName() : report.getSuspectedDrug());
        m.put("reactionDesc", report.getReactionDesc());
        m.put("severity", report.getSeverity());
        m.put("causality", report.getCausality());
        m.put("reportedAt", report.getReportedAt());
        return m;
    }
}
