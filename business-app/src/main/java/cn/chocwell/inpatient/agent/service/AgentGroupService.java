package cn.chocwell.inpatient.agent.service;

import cn.chocwell.inpatient.agent.dto.*;
import cn.chocwell.inpatient.agent.entity.AgentGroup;
import cn.chocwell.inpatient.agent.entity.AgentGroupEdge;
import cn.chocwell.inpatient.agent.entity.AgentGroupNode;
import cn.chocwell.inpatient.agent.mapper.*;
import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class AgentGroupService {
    private final AgentGroupMapper groupMapper;
    private final AgentGroupNodeMapper nodeMapper;
    private final AgentGroupEdgeMapper edgeMapper;
    private final IdGenerator idGen;
    private final AgentGroupRunner agentGroupRunner;
    private final ObjectMapper om = new ObjectMapper();

    public AgentGroupService(AgentGroupMapper groupMapper, AgentGroupNodeMapper nodeMapper,
                             AgentGroupEdgeMapper edgeMapper, IdGenerator idGen,
                             AgentGroupRunner agentGroupRunner) {
        this.groupMapper = groupMapper;
        this.nodeMapper = nodeMapper;
        this.edgeMapper = edgeMapper;
        this.idGen = idGen;
        this.agentGroupRunner = agentGroupRunner;
    }

    public PageResult<AgentGroupDto> page(long page, long size, String q, String status) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200L, size));
        var res = groupMapper.selectGroupPage(p, q, status);
        List<AgentGroupDto> items = new ArrayList<>();
        for (Map<String, Object> row : res.getRecords()) {
            items.add(groupRowToDto(row));
        }
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public AgentGroupDetailDto detail(Long id) {
        Map<String, Object> row = groupMapper.selectGroupDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        AgentGroupDetailDto d = new AgentGroupDetailDto();
        copy(groupRowToDto(row), d);
        d.setNodes(loadNodes(id));
        d.setEdges(loadEdges(id));
        return d;
    }

    @Transactional
    public AgentGroupDetailDto create(AgentGroupCreateRequest req) {
        QueryWrapper<AgentGroup> qw = new QueryWrapper<AgentGroup>().eq("code", req.getCode()).isNull("deleted_at");
        if (groupMapper.selectCount(qw) > 0) throw new BusinessException(ErrorCode.CONFLICT, "组编码已存在");
        AgentGroup g = new AgentGroup();
        g.setId(idGen.nextId());
        g.setTenantId(1L);
        g.setCode(req.getCode());
        g.setName(req.getName());
        g.setDescription(req.getDescription());
        g.setStatus(req.getStatus() == null ? "draft" : req.getStatus());
        g.setVersion(0);
        g.setDagJson(buildDagJson(req.getCategory(), req.getTriggerType(), req.getTriggerDetail(), req.getNodes(), req.getEdges()));
        groupMapper.insertGroup(g);
        if (req.getNodes() != null || req.getEdges() != null) {
            replaceNodesAndEdges(g.getId(), req.getNodes(), req.getEdges());
        }
        return detail(g.getId());
    }

    @Transactional
    public AgentGroupDetailDto update(Long id, AgentGroupUpdateRequest req) {
        AgentGroup g = groupMapper.selectById(id);
        if (g == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (req.getName() != null) g.setName(req.getName());
        if (req.getDescription() != null) g.setDescription(req.getDescription());
        if (req.getStatus() != null) g.setStatus(req.getStatus());
        // DAG 整体替换
        if (req.getNodes() != null || req.getEdges() != null) {
            replaceNodesAndEdges(id, req.getNodes(), req.getEdges());
            g.setDagJson(buildDagJson(req.getCategory(), req.getTriggerType(), req.getTriggerDetail(), req.getNodes(), req.getEdges()));
        }
        groupMapper.updateGroup(g);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        if (groupMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        groupMapper.deleteById(id);
    }

    /**
     * 手动触发智能体组（单患者，调试/录视频用）。批量正式路径走 Cohort → AgentRunner。
     * 不开事务：DAG 执行器内部分步落库（每步独立提交），失败要保留已完成步骤。
     */
    public Map<String, Object> run(Long id, Long patientId) {
        if (groupMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (patientId == null) throw new BusinessException(ErrorCode.BUSINESS, "请提供 patientId");
        long reportId = agentGroupRunner.runDagStandalone(id, patientId);
        return Map.of("reportId", reportId, "status", "pending_review");
    }

    // ---------- helpers ----------

    private void replaceNodesAndEdges(Long groupId, List<AgentGroupNodeDto> nodes, List<AgentGroupEdgeDto> edges) {
        nodeMapper.deleteByGroup(groupId);
        edgeMapper.deleteByGroup(groupId);
        if (nodes != null) {
            for (AgentGroupNodeDto nd : nodes) {
                AgentGroupNode n = new AgentGroupNode();
                n.setId(idGen.nextId());
                n.setGroupId(groupId);
                n.setNodeId(nd.getId());
                n.setNodeKey(nd.getId());
                n.setNodeType("agent");
                n.setAgentId(nd.getAgentId());
                n.setAgentName(nd.getAgentName());
                if (nd.getPosition() != null) {
                    n.setPositionX(nd.getPosition().getX());
                    n.setPositionY(nd.getPosition().getY());
                }
                try {
                    n.setConfigJson(nd.getConfig() == null ? "{}" : om.writeValueAsString(nd.getConfig()));
                } catch (Exception e) {
                    n.setConfigJson("{}");
                }
                n.setOrgId(1L);
                nodeMapper.insertNode(n);
            }
        }
        if (edges != null) {
            int order = 0;
            for (AgentGroupEdgeDto ed : edges) {
                AgentGroupEdge e = new AgentGroupEdge();
                e.setGroupId(groupId);
                e.setFromNodeId(ed.getFrom());
                e.setToNodeId(ed.getTo());
                e.setCondition(ed.getCondition());
                e.setSortOrder(order++);
                e.setOrgId(1L);
                e.setCreatedAt(OffsetDateTime.now());
                edgeMapper.insert(e);
            }
        }
    }

    private List<AgentGroupNodeDto> loadNodes(Long groupId) {
        List<AgentGroupNodeDto> list = new ArrayList<>();
        for (Map<String, Object> row : nodeMapper.selectByGroup(groupId)) {
            AgentGroupNodeDto n = new AgentGroupNodeDto();
            n.setId((String) row.get("nodeId"));
            if (n.getId() == null) n.setId((String) row.get("nodeKey"));
            Object aid = row.get("agentId");
            if (aid instanceof Number nb) n.setAgentId(nb.longValue());
            String aname = (String) row.get("agentName");
            if (aname == null) aname = (String) row.get("agentNameJoined");
            n.setAgentName(aname);
            AgentGroupNodeDto.Position pos = new AgentGroupNodeDto.Position();
            Object px = row.get("positionX"); if (px instanceof Number n2) pos.setX(n2.intValue());
            Object py = row.get("positionY"); if (py instanceof Number n2) pos.setY(n2.intValue());
            n.setPosition(pos);
            String cj = (String) row.get("configJson");
            if (cj != null && !cj.isEmpty()) {
                try { n.setConfig(om.readValue(cj, Map.class)); } catch (Exception ignored) {}
            }
            list.add(n);
        }
        return list;
    }

    private List<AgentGroupEdgeDto> loadEdges(Long groupId) {
        List<AgentGroupEdgeDto> list = new ArrayList<>();
        for (Map<String, Object> row : edgeMapper.selectByGroup(groupId)) {
            AgentGroupEdgeDto e = new AgentGroupEdgeDto();
            e.setFrom((String) row.get("fromNodeId"));
            e.setTo((String) row.get("toNodeId"));
            e.setCondition((String) row.get("condition"));
            list.add(e);
        }
        return list;
    }

    private AgentGroupDto groupRowToDto(Map<String, Object> row) {
        AgentGroupDto d = new AgentGroupDto();
        Object id = row.get("id"); if (id instanceof Number n) d.setId(n.longValue());
        d.setName((String) row.get("name"));
        d.setDescription((String) row.get("description"));
        d.setStatus((String) row.get("status"));
        String dagJson = (String) row.get("dagJson");
        if (dagJson != null && !dagJson.isBlank()) {
            try {
                Map<String, Object> dag = om.readValue(dagJson, Map.class);
                Object category = dag.get("category");
                if (category != null) d.setCategory(String.valueOf(category));
                Object triggerType = dag.get("triggerType");
                if (triggerType != null) d.setTriggerType(String.valueOf(triggerType));
                Object triggerDetail = dag.get("triggerDetail");
                if (triggerDetail != null) d.setTriggerDetail(String.valueOf(triggerDetail));
            } catch (Exception ignored) {}
        }
        Object ca = row.get("createdAt");
        if (ca instanceof OffsetDateTime o) d.setCreatedAt(o);
        Object ua = row.get("lastModifiedAt");
        if (ua instanceof OffsetDateTime o) d.setLastModifiedAt(o);
        return d;
    }

    private static void copy(AgentGroupDto src, AgentGroupDetailDto dst) {
        dst.setId(src.getId()); dst.setName(src.getName());
        dst.setDescription(src.getDescription()); dst.setCategory(src.getCategory());
        dst.setStatus(src.getStatus()); dst.setOwnerName(src.getOwnerName());
        dst.setCreatedAt(src.getCreatedAt()); dst.setLastModifiedAt(src.getLastModifiedAt());
        dst.setTriggerType(src.getTriggerType()); dst.setTriggerDetail(src.getTriggerDetail());
        dst.setInvocations7d(src.getInvocations7d()); dst.setAcceptanceRate(src.getAcceptanceRate());
        dst.setAvgDurationMs(src.getAvgDurationMs()); dst.setLastRunAt(src.getLastRunAt());
    }

    private String buildDagJson(String category, String triggerType, String triggerDetail,
                                List<AgentGroupNodeDto> nodes, List<AgentGroupEdgeDto> edges) {
        try {
            Map<String, Object> dag = new java.util.LinkedHashMap<>();
            dag.put("category", category);
            dag.put("triggerType", triggerType);
            dag.put("triggerDetail", triggerDetail);
            dag.put("nodes", nodes == null ? List.of() : nodes);
            dag.put("edges", edges == null ? List.of() : edges);
            return om.writeValueAsString(dag);
        } catch (Exception e) {
            return "{}";
        }
    }
}
