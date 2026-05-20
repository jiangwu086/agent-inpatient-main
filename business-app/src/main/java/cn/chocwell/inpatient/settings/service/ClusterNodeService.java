package cn.chocwell.inpatient.settings.service;

import cn.chocwell.inpatient.settings.entity.SysClusterNode;
import cn.chocwell.inpatient.settings.mapper.SysClusterNodeMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class ClusterNodeService {
    private static final long STALE_SECONDS = 90;

    private final SysClusterNodeMapper mapper;

    public ClusterNodeService(SysClusterNodeMapper mapper) {
        this.mapper = mapper;
    }

    public List<Map<String, Object>> list() {
        QueryWrapper<SysClusterNode> q = new QueryWrapper<SysClusterNode>().orderByAsc("role").orderByAsc("host");
        List<SysClusterNode> nodes = mapper.selectList(q);
        OffsetDateTime now = OffsetDateTime.now();
        List<Map<String, Object>> out = new ArrayList<>();
        for (SysClusterNode n : nodes) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("host", n.getHost());
            m.put("ip", n.getIp());
            m.put("role", n.getRole());
            // 心跳超时降级
            String status = n.getStatus();
            if (n.getLastHeartbeatAt() != null) {
                long ageSec = Duration.between(n.getLastHeartbeatAt(), now).getSeconds();
                if (ageSec > STALE_SECONDS) status = "down";
            }
            m.put("status", status == null ? "unknown" : status);
            long uptimeDays = 0;
            if (n.getUptimeStartedAt() != null) {
                uptimeDays = Duration.between(n.getUptimeStartedAt(), now).toDays();
            }
            m.put("uptimeDays", uptimeDays);
            m.put("appVersion", n.getAppVersion());
            m.put("lastHeartbeatAt", n.getLastHeartbeatAt());
            out.add(m);
        }
        return out;
    }

    @Transactional
    public SysClusterNode heartbeat(String host, String ip, String role, String appVersion, String metadataJson) {
        QueryWrapper<SysClusterNode> q = new QueryWrapper<SysClusterNode>().eq("host", host).eq("role", role);
        SysClusterNode cur = mapper.selectOne(q);
        OffsetDateTime now = OffsetDateTime.now();
        if (cur == null) {
            cur = new SysClusterNode();
            cur.setHost(host);
            cur.setIp(ip);
            cur.setRole(role);
            cur.setStatus("healthy");
            cur.setUptimeStartedAt(now);
            cur.setLastHeartbeatAt(now);
            cur.setAppVersion(appVersion);
            cur.setMetadataJson(metadataJson);
            cur.setOrgId(1L);
            mapper.insert(cur);
        } else {
            cur.setLastHeartbeatAt(now);
            if (ip != null) cur.setIp(ip);
            if (appVersion != null) cur.setAppVersion(appVersion);
            if (metadataJson != null) cur.setMetadataJson(metadataJson);
            if (!"healthy".equals(cur.getStatus())) cur.setStatus("healthy");
            mapper.updateById(cur);
        }
        return cur;
    }
}
