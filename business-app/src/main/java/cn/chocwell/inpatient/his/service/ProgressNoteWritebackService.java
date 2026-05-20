package cn.chocwell.inpatient.his.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.his.adapter.HisPushResult;
import cn.chocwell.inpatient.his.adapter.IHisConnector;
import cn.chocwell.inpatient.his.entity.PrescriptionSignoff;
import cn.chocwell.inpatient.his.entity.ProgressNoteWriteback;
import cn.chocwell.inpatient.his.mapper.PrescriptionSignoffMapper;
import cn.chocwell.inpatient.his.mapper.ProgressNoteWritebackMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 病程回写：signoff_complete 后由 SignoffService 调用。
 */
@Service
public class ProgressNoteWritebackService {
    private static final Logger log = LoggerFactory.getLogger(ProgressNoteWritebackService.class);

    private final ProgressNoteWritebackMapper noteMapper;
    private final PrescriptionSignoffMapper signoffMapper;
    private final IHisConnector hisConnector;
    private final SsoSignService ssoSignService;
    private final ConnectorPushService pushService;

    public ProgressNoteWritebackService(ProgressNoteWritebackMapper noteMapper,
                                        PrescriptionSignoffMapper signoffMapper,
                                        IHisConnector hisConnector,
                                        SsoSignService ssoSignService,
                                        ConnectorPushService pushService) {
        this.noteMapper = noteMapper;
        this.signoffMapper = signoffMapper;
        this.hisConnector = hisConnector;
        this.ssoSignService = ssoSignService;
        this.pushService = pushService;
    }

    @Transactional
    public ProgressNoteWriteback writebackFromSignoff(Long signoffId) {
        PrescriptionSignoff so = signoffMapper.selectById(signoffId);
        if (so == null) throw new BusinessException(ErrorCode.NOT_FOUND, "signoff not found");

        ProgressNoteWriteback pn = new ProgressNoteWriteback();
        pn.setEncounterId(so.getEncounterId());
        pn.setPatientId(so.getPatientId());
        pn.setSourceType("prescription_review");
        pn.setSourceId(so.getPrescriptionReviewId());
        pn.setNoteTitle("药师审方记录");
        pn.setNoteContent(buildContent(so));
        pn.setNoteTemplateCode("prescription_review_v1");
        pn.setSignedByPharmacist(so.getPharmacistId());
        pn.setSignedAt(so.getPharmacistDecidedAt());
        pn.setSignHash(ssoSignService.sign(null, pn.getNoteContent()));
        pn.setHisWritebackStatus("pending");
        pn.setRetryCount(0);
        pn.setOrgId(1L);
        noteMapper.insert(pn);

        HisPushResult result = hisConnector.pushProgressNote(pn);
        pn.setHisWritebackStatus(result.isSuccess() ? "acked" : "failed");
        pn.setHisWritebackError(result.isSuccess() ? null : result.getErrorMessage());
        if (result.isSuccess()) {
            pn.setHisDocId(result.getHisRefNo());
            pn.setHisWritebackAt(OffsetDateTime.now());
        }
        noteMapper.updateById(pn);
        pushService.enqueueAndPush("progress_note", pn.getId(),
                "/progress-note/writeback", "{\"sourceType\":\"prescription_review\",\"sourceId\":\""
                + so.getPrescriptionReviewId() + "\"}", result);

        // 回填 signoff
        so.setWritebackProgressNoteId(pn.getId());
        if ("acked".equals(pn.getHisWritebackStatus())) {
            so.setStatus("writeback_done");
            so.setStatusUpdatedAt(OffsetDateTime.now());
        }
        signoffMapper.updateById(so);
        return pn;
    }

    @Transactional
    public ProgressNoteWriteback retry(Long id) {
        ProgressNoteWriteback pn = noteMapper.selectById(id);
        if (pn == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if ("acked".equals(pn.getHisWritebackStatus())) return pn;
        HisPushResult result = hisConnector.pushProgressNote(pn);
        pn.setHisWritebackStatus(result.isSuccess() ? "acked" : "failed");
        pn.setHisWritebackError(result.isSuccess() ? null : result.getErrorMessage());
        if (result.isSuccess()) {
            pn.setHisDocId(result.getHisRefNo());
            pn.setHisWritebackAt(OffsetDateTime.now());
        }
        pn.setRetryCount((pn.getRetryCount() == null ? 0 : pn.getRetryCount()) + 1);
        noteMapper.updateById(pn);
        return pn;
    }

    public PageResult<Map<String, Object>> page(long page, long size, String status) {
        QueryWrapper<ProgressNoteWriteback> q = new QueryWrapper<>();
        if (status != null && !status.isBlank()) q.eq("his_writeback_status", status);
        q.orderByDesc("created_at");
        Page<ProgressNoteWriteback> p = new Page<>(page, Math.min(200, size));
        Page<ProgressNoteWriteback> r = noteMapper.selectPage(p, q);
        List<Map<String, Object>> items = r.getRecords().stream().map(this::toView).collect(Collectors.toList());
        return PageResult.of(items, r.getTotal(), r.getCurrent(), r.getSize());
    }

    private Map<String, Object> toView(ProgressNoteWriteback p) {
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("id", "PN-" + p.getId());
        v.put("encounterId", String.valueOf(p.getEncounterId()));
        v.put("docId", p.getHisDocId());
        v.put("hisPushStatus", ConnectorPushService.mapStatusToHisPushStatus(p.getHisWritebackStatus()));
        v.put("hisPushedAt", p.getHisWritebackAt());
        v.put("hisAckedAt", p.getHisWritebackAt());
        v.put("retryCount", p.getRetryCount() == null ? 0 : p.getRetryCount());
        v.put("errorMessage", p.getHisWritebackError());
        String s = p.getNoteContent();
        v.put("contentSummary", s == null ? "" : (s.length() > 80 ? s.substring(0, 80) + "..." : s));
        v.put("sourceType", p.getSourceType());
        v.put("sourceId", p.getSourceId());
        return v;
    }

    private String buildContent(PrescriptionSignoff so) {
        var cu = CurrentUserHolder.get();
        String op = cu == null ? "系统" : cu.getDisplayName();
        StringBuilder sb = new StringBuilder();
        sb.append("药师审方记录\n");
        sb.append("审方单 ID：").append(so.getPrescriptionReviewId()).append('\n');
        sb.append("药师：").append(so.getPharmacistName() == null ? op : so.getPharmacistName()).append('\n');
        sb.append("决策：").append(so.getPharmacistDecision()).append('\n');
        if (so.getPharmacistComment() != null) sb.append("意见：").append(so.getPharmacistComment()).append('\n');
        sb.append("医生回复：").append(so.getPhysicianResponse()).append('\n');
        if (so.getPhysicianReason() != null) sb.append("回复理由：").append(so.getPhysicianReason()).append('\n');
        return sb.toString();
    }
}
