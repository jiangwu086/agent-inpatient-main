package cn.chocwell.inpatient.knowledge;

import cn.chocwell.inpatient.knowledge.dto.KnowledgeBaseDto;
import cn.chocwell.inpatient.knowledge.dto.KnowledgeDocumentDto;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class KnowledgeBaseDtoTest {
    private final ObjectMapper om = new ObjectMapper();

    @Test
    void serializesAllFields() throws Exception {
        KnowledgeBaseDto d = new KnowledgeBaseDto();
        d.setId(1L);
        d.setCode("kb_drug");
        d.setName("药品知识库");
        d.setCategory("drug");
        d.setVisibility("public");
        d.setEmbedModel("bge-m3");
        d.setVectorDim(1024);
        d.setChunkStrategy("semantic");
        d.setDocs(5);
        d.setChunks(120);
        d.setTotalSize(1024L * 1024L);
        d.setQueryStats7d(42L);

        KnowledgeDocumentDto doc = new KnowledgeDocumentDto();
        doc.setId(11L);
        doc.setFilename("test.pdf");
        doc.setSize(1024L);
        doc.setType("pdf");
        doc.setChunks(10);
        doc.setStatus("ready");
        doc.setTags(List.of("药品", "抗菌"));
        d.setDocuments(List.of(doc));

        String json = om.writeValueAsString(d);
        assertTrue(json.contains("\"code\":\"kb_drug\""));
        assertTrue(json.contains("\"embedModel\":\"bge-m3\""));
        assertTrue(json.contains("\"queryStats7d\":42"));
        assertTrue(json.contains("\"filename\":\"test.pdf\""));
    }

    @Test
    void documentDtoStatusReadyVsProcessing() {
        KnowledgeDocumentDto a = new KnowledgeDocumentDto();
        a.setStatus("ready");
        KnowledgeDocumentDto b = new KnowledgeDocumentDto();
        b.setStatus("processing");
        assertEquals("ready", a.getStatus());
        assertNotEquals(a.getStatus(), b.getStatus());
    }
}
