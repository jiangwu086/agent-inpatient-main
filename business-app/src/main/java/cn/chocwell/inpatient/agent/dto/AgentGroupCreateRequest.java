package cn.chocwell.inpatient.agent.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

@Data
public class AgentGroupCreateRequest {
    @NotBlank
    private String code;
    @NotBlank
    private String name;
    private String description;
    private String category;
    private String status;
    private String triggerType;
    private String triggerDetail;
    private List<AgentGroupNodeDto> nodes;
    private List<AgentGroupEdgeDto> edges;
}
