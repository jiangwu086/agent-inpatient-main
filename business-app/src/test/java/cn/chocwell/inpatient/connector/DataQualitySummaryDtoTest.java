package cn.chocwell.inpatient.connector;

import cn.chocwell.inpatient.connector.dto.DataQualitySummaryDto;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class DataQualitySummaryDtoTest {
    private final ObjectMapper om = new ObjectMapper();

    @Test
    void shape() throws Exception {
        DataQualitySummaryDto d = new DataQualitySummaryDto();
        DataQualitySummaryDto.Metric m = new DataQualitySummaryDto.Metric();
        m.setValue(0.942);
        m.setTrend(0.021);
        m.setBaseline(0.95);
        d.setFieldCoverage(m);

        DataQualitySummaryDto.SourceQuality sq = new DataQualitySummaryDto.SourceQuality();
        sq.setCode("xy_his_main");
        sq.setName("协和-HIS");
        sq.setCoverage(0.982);
        sq.setMatchRate(0.951);
        sq.setParseRate(0.997);
        sq.setTodayCount(12387L);
        sq.setStatus("active");
        d.setSources(List.of(sq));

        DataQualitySummaryDto.IssueField i = new DataQualitySummaryDto.IssueField();
        i.setField("Patient.height_cm");
        i.setValue(0.0);
        i.setReason("未配置映射");
        d.setTopIssueFields(List.of(i));

        String json = om.writeValueAsString(d);
        // 关键字段对齐前端 dataQualitySummary
        assertTrue(json.contains("\"fieldCoverage\""));
        assertTrue(json.contains("\"sources\""));
        assertTrue(json.contains("\"topIssueFields\""));
        assertTrue(json.contains("\"matchRate\":0.951"));
        assertTrue(json.contains("\"todayCount\":12387"));
    }
}
