package cn.chocwell.inpatient.agent.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class AgentGroupDetailDto extends AgentGroupDto {
    private List<AgentGroupNodeDto> nodes;
    private List<AgentGroupEdgeDto> edges;
}
