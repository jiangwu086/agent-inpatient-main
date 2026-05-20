package cn.chocwell.inpatient.connector.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.connector.dto.ImportTaskCreateRequest;
import cn.chocwell.inpatient.connector.dto.ImportTaskDto;
import cn.chocwell.inpatient.connector.dto.ImportTaskEventDto;
import cn.chocwell.inpatient.connector.entity.ConnectorImportTask;
import cn.chocwell.inpatient.connector.entity.ConnectorImportTaskEvent;
import cn.chocwell.inpatient.connector.mapper.ConnectorImportTaskEventMapper;
import cn.chocwell.inpatient.connector.mapper.ConnectorImportTaskMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Service
public class ImportTaskService {
    private final ConnectorImportTaskMapper taskMapper;
    private final ConnectorImportTaskEventMapper eventMapper;
    private final ObjectMapper om;
    private final ExecutorService executor = Executors.newFixedThreadPool(2, r -> {
        Thread t = new Thread(r, "import-task-worker");
        t.setDaemon(true);
        return t;
    });

    public ImportTaskService(ConnectorImportTaskMapper taskMapper,
                             ConnectorImportTaskEventMapper eventMapper,
                             ObjectMapper om) {
        this.taskMapper = taskMapper;
        this.eventMapper = eventMapper;
        this.om = om;
    }

    @PreDestroy
    public void shutdown() {
        executor.shutdownNow();
    }

    public PageResult<ImportTaskDto> page(long page, long size, String q, String status, Long connectorId) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = taskMapper.selectTaskPage(p, q, status, connectorId);
        List<ImportTaskDto> items = res.getRecords().stream().map(this::rowToDto).toList();
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public ImportTaskDto detail(Long id) {
        Map<String, Object> row = taskMapper.selectTaskDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND, "ImportTask 不存在");
        return rowToDto(row);
    }

    @Transactional
    public ImportTaskDto create(ImportTaskCreateRequest req) {
        ConnectorImportTask t = new ConnectorImportTask();
        t.setTaskName(req.getName());
        t.setSource(req.getSource());
        t.setConnectorId(req.getConnectorId());
        if (req.getResourceTypes() != null) {
            t.setResourceTypesJson(writeJson(req.getResourceTypes()));
        }
        t.setRangeFrom(req.getRangeFrom());
        t.setRangeTo(req.getRangeTo());
        t.setStatus("pending");
        t.setTotalCount(req.getTotal() == null ? 0L : req.getTotal());
        t.setDoneCount(0L);
        t.setFailedCount(0L);
        t.setDescription(req.getDescription());
        CurrentUser cu = CurrentUserHolder.get();
        if (cu != null) t.setCreatorId(cu.getId());
        t.setOrgId(1L);
        taskMapper.insertWithJsonb(t);
        addEvent(t.getId(), "info", "任务创建", null);
        return detail(t.getId());
    }

    @Transactional
    public ImportTaskDto start(Long id) {
        ConnectorImportTask t = taskMapper.selectById(id);
        if (t == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (!"pending".equals(t.getStatus()) && !"paused".equals(t.getStatus()) && !"failed".equals(t.getStatus())) {
            throw new BusinessException(ErrorCode.BUSINESS, "当前状态无法启动: " + t.getStatus());
        }
        taskMapper.updateStatus(id, "running");
        addEvent(id, "info", "任务启动", null);
        executor.submit(() -> mockRun(id));
        return detail(id);
    }

    @Transactional
    public ImportTaskDto pause(Long id) {
        ConnectorImportTask t = mustGet(id);
        if (!"running".equals(t.getStatus())) {
            throw new BusinessException(ErrorCode.BUSINESS, "仅 running 可暂停");
        }
        taskMapper.updateStatus(id, "paused");
        addEvent(id, "info", "任务暂停", null);
        return detail(id);
    }

    @Transactional
    public ImportTaskDto resume(Long id) {
        ConnectorImportTask t = mustGet(id);
        if (!"paused".equals(t.getStatus())) {
            throw new BusinessException(ErrorCode.BUSINESS, "仅 paused 可恢复");
        }
        taskMapper.updateStatus(id, "running");
        addEvent(id, "info", "任务恢复", null);
        executor.submit(() -> mockRun(id));
        return detail(id);
    }

    @Transactional
    public ImportTaskDto cancel(Long id) {
        ConnectorImportTask t = mustGet(id);
        if ("completed".equals(t.getStatus()) || "cancelled".equals(t.getStatus())) {
            throw new BusinessException(ErrorCode.BUSINESS, "已结束的任务不可取消");
        }
        taskMapper.updateStatus(id, "cancelled");
        addEvent(id, "warning", "任务取消", null);
        return detail(id);
    }

    @Transactional
    public ImportTaskDto retry(Long id) {
        ConnectorImportTask t = mustGet(id);
        if (!"failed".equals(t.getStatus()) && !"cancelled".equals(t.getStatus())) {
            throw new BusinessException(ErrorCode.BUSINESS, "仅 failed/cancelled 可重试");
        }
        taskMapper.updateStatus(id, "pending");
        addEvent(id, "info", "准备重试", null);
        return start(id);
    }

    @Transactional
    public Map<String, Object> retryLine(Long id, Integer lineNo) {
        ConnectorImportTask t = mustGet(id);
        addEvent(id, "info", "行重试 lineNo=" + lineNo, null);
        return Map.of("taskId", id, "lineNo", lineNo, "queued", true);
    }

    public PageResult<ImportTaskEventDto> eventPage(Long id, long page, long size, String level) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(500, size));
        var res = eventMapper.selectEventPage(p, id, level);
        List<ImportTaskEventDto> items = res.getRecords().stream().map(this::rowToEventDto).toList();
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    // ---------- mock 异步 ----------

    private void mockRun(Long id) {
        // 模拟进度：B4 占位，仅做事件标记，真实 worker 在 B8 实现
        try {
            Thread.sleep(50);
            ConnectorImportTask t = taskMapper.selectById(id);
            if (t == null || !"running".equals(t.getStatus())) return;
            addEvent(id, "info", "处理中（mock 占位）", null);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private void addEvent(Long taskId, String level, String message, String rawPayload) {
        ConnectorImportTaskEvent e = new ConnectorImportTaskEvent();
        e.setTaskId(taskId);
        e.setLevel(level);
        e.setMessage(message);
        e.setRawPayload(rawPayload);
        e.setOrgId(1L);
        eventMapper.insertEvent(e);
    }

    private ConnectorImportTask mustGet(Long id) {
        ConnectorImportTask t = taskMapper.selectById(id);
        if (t == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return t;
    }

    private String writeJson(Object o) {
        try { return om.writeValueAsString(o); } catch (Exception e) { return "[]"; }
    }

    @SuppressWarnings("unchecked")
    private List<String> parseStringList(String json) {
        if (json == null || json.isBlank() || "null".equals(json) || "[]".equals(json)) return Collections.emptyList();
        try { return om.readValue(json, List.class); } catch (Exception e) { return Collections.emptyList(); }
    }

    private ImportTaskDto rowToDto(Map<String, Object> row) {
        ImportTaskDto d = new ImportTaskDto();
        d.setId(((Number) row.get("id")).longValue());
        d.setName((String) row.get("taskName"));
        d.setSource((String) row.get("source"));
        Object cid = row.get("connectorId");
        if (cid != null) d.setConnectorId(((Number) cid).longValue());
        d.setResourceTypes(parseStringList((String) row.get("resourceTypesJson")));
        Object rf = row.get("rangeFrom");
        if (rf instanceof LocalDate) d.setRangeFrom((LocalDate) rf);
        else if (rf instanceof java.sql.Date) d.setRangeFrom(((java.sql.Date) rf).toLocalDate());
        Object rt = row.get("rangeTo");
        if (rt instanceof LocalDate) d.setRangeTo((LocalDate) rt);
        else if (rt instanceof java.sql.Date) d.setRangeTo(((java.sql.Date) rt).toLocalDate());
        d.setStatus((String) row.get("status"));
        d.setTotal(asLongVal(row.get("totalCount")));
        d.setDone(asLongVal(row.get("doneCount")));
        d.setFailed(asLongVal(row.get("failedCount")));
        Object rate = row.get("rateRowsPerSec");
        if (rate instanceof Number) d.setRateRowsPerSec(((Number) rate).doubleValue());
        Object prog = row.get("progress");
        if (prog instanceof Number) d.setProgress(((Number) prog).doubleValue());
        Object ea = row.get("etaAt");
        if (ea instanceof OffsetDateTime) d.setEta((OffsetDateTime) ea);
        Object sa = row.get("startedAt");
        if (sa instanceof OffsetDateTime) d.setStartedAt((OffsetDateTime) sa);
        Object fa = row.get("finishedAt");
        if (fa instanceof OffsetDateTime) d.setFinishedAt((OffsetDateTime) fa);
        d.setCreatorName(String.valueOf(row.getOrDefault("creatorId", "")));
        d.setDescription((String) row.get("description"));
        return d;
    }

    private ImportTaskEventDto rowToEventDto(Map<String, Object> row) {
        ImportTaskEventDto d = new ImportTaskEventDto();
        d.setId(((Number) row.get("id")).longValue());
        d.setTaskId(((Number) row.get("taskId")).longValue());
        Object ts = row.get("ts");
        if (ts instanceof OffsetDateTime) d.setTs((OffsetDateTime) ts);
        d.setLevel((String) row.get("level"));
        d.setMessage((String) row.get("message"));
        d.setRawPayload((String) row.get("rawPayload"));
        return d;
    }

    private static Long asLongVal(Object v) {
        return v == null ? 0L : ((Number) v).longValue();
    }
}
