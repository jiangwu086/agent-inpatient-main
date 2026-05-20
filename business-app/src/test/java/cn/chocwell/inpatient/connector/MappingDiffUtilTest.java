package cn.chocwell.inpatient.connector;

import cn.chocwell.inpatient.connector.dto.MappingFieldRuleDto;
import cn.chocwell.inpatient.connector.dto.MappingVersionDto;
import cn.chocwell.inpatient.connector.entity.ConnectorMappingField;
import cn.chocwell.inpatient.connector.service.MappingDiffUtil;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class MappingDiffUtilTest {

    private final ObjectMapper om = new ObjectMapper();

    @Test
    void diffComputesAddedModifiedRemoved() throws Exception {
        ConnectorMappingField oldA = field("PAT.NAME", "patient.name", "direct", null, false);
        ConnectorMappingField oldB = field("PAT.SEX", "patient.gender", "value_map", "M:male,F:female", false);

        MappingFieldRuleDto newA = dto("PAT.NAME", "patient.name", "direct", null, false);
        MappingFieldRuleDto newBModified = dto("PAT.SEX", "patient.gender", "value_map", "M:male,F:female,9:unknown", false);
        MappingFieldRuleDto newC = dto("PAT.PHONE", "patient.phone", "direct", null, true);

        String diff = MappingDiffUtil.diff(List.of(oldA, oldB), List.of(newA, newBModified, newC), om);
        JsonNode root = om.readTree(diff);
        assertEquals(1, root.get("added").size());
        assertEquals(1, root.get("modified").size());
        assertEquals(0, root.get("removed").size());

        MappingVersionDto.FieldDiff sum = MappingDiffUtil.summary(diff, om);
        assertEquals(1, sum.getAdded());
        assertEquals(1, sum.getModified());
        assertEquals(0, sum.getRemoved());
    }

    @Test
    void diffDetectsRemoved() throws Exception {
        ConnectorMappingField oldA = field("a", "x", "direct", null, false);
        ConnectorMappingField oldB = field("b", "y", "direct", null, false);
        String diff = MappingDiffUtil.diff(List.of(oldA, oldB), List.of(dto("a", "x", "direct", null, false)), om);
        JsonNode root = om.readTree(diff);
        assertEquals(0, root.get("added").size());
        assertEquals(1, root.get("removed").size());
    }

    @Test
    void snapshotSerializesAllFields() throws Exception {
        MappingFieldRuleDto a = dto("PAT.NAME", "patient.name", "direct", null, true);
        String snap = MappingDiffUtil.snapshotJson(List.of(a), om);
        JsonNode root = om.readTree(snap);
        assertTrue(root.isArray());
        assertEquals(1, root.size());
        assertEquals("PAT.NAME", root.get(0).get("sourceField").asText());
        assertTrue(root.get(0).get("required").asBoolean());
    }

    @Test
    void emptyOldDiffsAllAsAdded() throws Exception {
        String diff = MappingDiffUtil.diff(List.of(), List.of(dto("a", "x", "direct", null, false)), om);
        JsonNode root = om.readTree(diff);
        assertEquals(1, root.get("added").size());
        assertEquals(0, root.get("modified").size());
        assertEquals(0, root.get("removed").size());
    }

    @Test
    void summaryHandlesBlank() {
        MappingVersionDto.FieldDiff d = MappingDiffUtil.summary(null, om);
        assertEquals(0, d.getAdded());
        assertEquals(0, d.getModified());
        assertEquals(0, d.getRemoved());
    }

    private static ConnectorMappingField field(String src, String tgt, String ruleType, String transformation, boolean required) {
        ConnectorMappingField f = new ConnectorMappingField();
        f.setSourceField(src);
        f.setTargetField(tgt);
        f.setRuleType(ruleType);
        f.setTransformation(transformation);
        f.setRequired(required);
        return f;
    }

    private static MappingFieldRuleDto dto(String src, String tgt, String type, String transformation, boolean required) {
        MappingFieldRuleDto d = new MappingFieldRuleDto();
        d.setSourceField(src);
        d.setTargetField(tgt);
        d.setType(type);
        d.setTransformation(transformation);
        d.setRequired(required);
        return d;
    }
}
