package cn.chocwell.inpatient.agent;

import cn.chocwell.inpatient.agent.dto.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertEquals;

class AgentDtoTest {
    private final ObjectMapper om = new ObjectMapper();

    @Test
    void agentDtoSerializesCamelCase() throws Exception {
        AgentDto d = new AgentDto();
        d.setId(1L);
        d.setCode("antibiotic_review");
        d.setName("抗菌药物审方");
        d.setStatus("active");
        d.setCurrentVersion(3);
        d.setStages(List.of("inpatient", "discharge"));
        d.setTriggerTypes(List.of("event", "manual"));
        d.setBusinessCategory("antibiotic");
        d.setCanaryPct(20);
        String json = om.writeValueAsString(d);
        assertTrue(json.contains("\"currentVersion\":3"));
        assertTrue(json.contains("\"businessCategory\":\"antibiotic\""));
        assertTrue(json.contains("\"canaryPct\":20"));
        assertTrue(json.contains("\"triggerTypes\":[\"event\",\"manual\"]"));
    }

    @Test
    void executionDtoUsesTokensInOutNotTokenUsage() throws Exception {
        AgentExecutionDto e = new AgentExecutionDto();
        e.setId("100001");
        e.setAgentName("抗菌药物审方");
        e.setTokensIn(500L);
        e.setTokensOut(120L);
        e.setStepCount(5);
        String json = om.writeValueAsString(e);
        assertTrue(json.contains("\"tokensIn\":500"), "Expected tokensIn camelCase");
        assertTrue(json.contains("\"tokensOut\":120"));
        assertTrue(json.contains("\"stepCount\":5"));
    }

    @Test
    void groupDtoAndDetailDtoCarryNodesEdges() throws Exception {
        AgentGroupNodeDto n = new AgentGroupNodeDto();
        n.setId("n1");
        n.setAgentId(7L);
        n.setAgentName("分诊");
        AgentGroupNodeDto.Position pos = new AgentGroupNodeDto.Position();
        pos.setX(100); pos.setY(200);
        n.setPosition(pos);

        AgentGroupEdgeDto ed = new AgentGroupEdgeDto();
        ed.setFrom("n1"); ed.setTo("n2"); ed.setCondition("高危");

        AgentGroupDetailDto g = new AgentGroupDetailDto();
        g.setId(99L);
        g.setName("跨阶段编排");
        g.setStatus("active");
        g.setNodes(List.of(n));
        g.setEdges(List.of(ed));

        String json = om.writeValueAsString(g);
        assertTrue(json.contains("\"from\":\"n1\""));
        assertTrue(json.contains("\"to\":\"n2\""));
        assertTrue(json.contains("\"condition\":\"高危\""));
        assertTrue(json.contains("\"position\":{\"x\":100,\"y\":200}"));
    }

    @Test
    void patientAgentRunDtoFields() throws Exception {
        PatientAgentRunDto p = new PatientAgentRunDto();
        p.setId(1L);
        p.setPatientId(101L);
        p.setAgentId(7L);
        p.setAgentName("肝肾功能调整");
        p.setStage("inpatient");
        p.setStatus("attention");
        p.setTitle("eGFR<60");
        p.setSummary("需调整剂量");
        String json = om.writeValueAsString(p);
        assertTrue(json.contains("\"agentName\":\"肝肾功能调整\""));
        assertTrue(json.contains("\"stage\":\"inpatient\""));
        assertTrue(json.contains("\"status\":\"attention\""));
    }

    @Test
    void parsePgArrayHandlesEmptyAndBraced() {
        assertEquals(0, cn.chocwell.inpatient.agent.service.AgentService.parsePgArray("{}").size());
        assertEquals(0, cn.chocwell.inpatient.agent.service.AgentService.parsePgArray(null).size());
        var r = cn.chocwell.inpatient.agent.service.AgentService.parsePgArray("{inpatient,discharge}");
        assertEquals(2, r.size());
        assertEquals("inpatient", r.get(0));
        assertEquals("discharge", r.get(1));
    }
}
