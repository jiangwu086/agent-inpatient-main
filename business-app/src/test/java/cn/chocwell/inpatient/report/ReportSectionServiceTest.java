package cn.chocwell.inpatient.report;

import cn.chocwell.inpatient.report.dto.ReportSectionDto;
import cn.chocwell.inpatient.report.entity.ReportSection;
import cn.chocwell.inpatient.report.mapper.ReportSectionMapper;
import cn.chocwell.inpatient.report.service.ReportSectionService;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ReportSectionServiceTest {

    @Test
    void replaceDeletesThenInserts() {
        ReportSectionMapper mapper = mock(ReportSectionMapper.class);
        ReportSectionService svc = new ReportSectionService(mapper);

        ReportSectionDto a = new ReportSectionDto();
        a.setTitle("一、患者基本情况");
        a.setContent(Map.of("paragraphs", List.of("男 / 65 岁")));

        ReportSectionDto b = new ReportSectionDto();
        b.setTitle("二、用药评估");
        b.setSortOrder(5);
        b.setContent(Map.of("paragraphs", List.of("万古霉素需调整剂量")));

        svc.replace(99L, List.of(a, b));

        verify(mapper).deleteByReport(99L);
        verify(mapper, times(2)).insertSection(any());
    }

    @Test
    void replaceWithNullClears() {
        ReportSectionMapper mapper = mock(ReportSectionMapper.class);
        ReportSectionService svc = new ReportSectionService(mapper);

        svc.replace(1L, null);

        verify(mapper).deleteByReport(1L);
        verify(mapper, never()).insertSection(any());
    }

    @Test
    void listConvertsContentJson() {
        ReportSectionMapper mapper = mock(ReportSectionMapper.class);
        ReportSection s = new ReportSection();
        s.setId(1L);
        s.setSortOrder(0);
        s.setTitle("section A");
        s.setContentJson("{\"hello\":\"world\"}");
        when(mapper.listByReport(eq(1L))).thenReturn(List.of(s));

        ReportSectionService svc = new ReportSectionService(mapper);
        var res = svc.list(1L);
        assertEquals(1, res.size());
        assertEquals("section A", res.get(0).getTitle());
        assertTrue(res.get(0).getContent() instanceof Map);
        assertEquals("world", ((Map<?, ?>) res.get(0).getContent()).get("hello"));
    }
}
