package cn.chocwell.inpatient.connector.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class ConnectorDetailDto extends ConnectorDto {
    private ConnectorConfigDto config;
    private List<ConnectorEventLogDto> recentEvents;
    private List<Long> linkedMappingIds;
    private List<SyncTrendPointDto> syncTrend7d;

    @Data
    public static class SyncTrendPointDto {
        private String date;       // yyyy-MM-dd
        private long ok;           // 当日 level='info'
        private long fail;         // 当日 level in ('warning','critical')
    }
}
