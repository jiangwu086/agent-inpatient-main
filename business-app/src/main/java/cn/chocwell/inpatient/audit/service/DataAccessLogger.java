package cn.chocwell.inpatient.audit.service;

import cn.chocwell.inpatient.audit.entity.DataAccessLog;
import cn.chocwell.inpatient.audit.mapper.DataAccessLogMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/**
 * 数据访问审计落库（异步）。
 * 复用 auditExecutor 线程池，失败不阻塞主流程。
 */
@Service
public class DataAccessLogger {
    private static final Logger log = LoggerFactory.getLogger(DataAccessLogger.class);

    private final DataAccessLogMapper mapper;

    public DataAccessLogger(DataAccessLogMapper mapper) {
        this.mapper = mapper;
    }

    @Async("auditExecutor")
    public void record(DataAccessLog entity) {
        try {
            mapper.insertAccess(entity);
        } catch (Exception e) {
            // 落库失败不影响业务，只警告（私有化环境通常 PG 在内网，几乎不会失败）
            log.warn("audit_data_access insert failed: {}", e.getMessage());
        }
    }
}
