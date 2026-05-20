package cn.chocwell.inpatient.his.controller;

import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.his.dto.PhysicianReplyRequest;
import cn.chocwell.inpatient.his.service.SignoffService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * HIS callback：内部接入，IP 白名单 + 不走 JWT 鉴权（由网关层处理）。
 */
@RestController
@RequestMapping("/api/v1/his/_internal")
@Tag(name = "HIS · Callback")
public class HisCallbackController {

    private final SignoffService signoffService;

    public HisCallbackController(SignoffService signoffService) {
        this.signoffService = signoffService;
    }

    @PostMapping("/physician-reply")
    @Operation(summary = "医生回复（HIS callback）")
    public Result<Map<String, Object>> physicianReply(@RequestBody PhysicianReplyRequest req) {
        var so = signoffService.onPhysicianReply(req.getReviewId(), req.getSsoTicket(),
                req.getResponse(), req.getReason());
        return Result.ok(signoffService.detail(so.getId()));
    }
}
