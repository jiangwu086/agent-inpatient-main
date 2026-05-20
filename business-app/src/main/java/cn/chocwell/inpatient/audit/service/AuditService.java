package cn.chocwell.inpatient.audit.service;

import cn.chocwell.inpatient.audit.entity.AuditLogEntity;
import cn.chocwell.inpatient.audit.mapper.AuditLogMapper;
import cn.chocwell.inpatient.common.util.IdGenerator;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class AuditService {
    private static final Logger log = LoggerFactory.getLogger(AuditService.class);

    private final AuditLogMapper mapper;
    private final IdGenerator idGen;
    private final ObjectMapper om = new ObjectMapper();

    public AuditService(AuditLogMapper mapper, IdGenerator idGen) {
        this.mapper = mapper;
        this.idGen = idGen;
    }

    @Async("auditExecutor")
    public void record(AuditLogEntity entity) {
        try {
            if (entity.getId() == null) entity.setId(idGen.nextId());
            if (entity.getResult() == null) entity.setResult("success");
            if (entity.getDetailJson() == null) entity.setDetailJson("{}");
            mapper.insertAuditLog(entity);
        } catch (Exception e) {
            log.warn("audit insert failed: {}", e.getMessage());
        }
    }

    public ObjectMapper getObjectMapper() {
        return om;
    }
}
