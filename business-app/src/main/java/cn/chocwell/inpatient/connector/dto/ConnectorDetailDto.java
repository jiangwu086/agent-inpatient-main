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
}
