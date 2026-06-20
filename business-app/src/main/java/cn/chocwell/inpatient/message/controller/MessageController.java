package cn.chocwell.inpatient.message.controller;

import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.message.service.MessageService;
import cn.chocwell.inpatient.message.service.MessagePushService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/message")
@Tag(name = "消息中心")
public class MessageController {

    private final MessageService service;
    private final MessagePushService pushService;

    public MessageController(MessageService service, MessagePushService pushService) {
        this.service = service;
        this.pushService = pushService;
    }

    @GetMapping("/messages")
    @Operation(summary = "消息列表")
    public Result<PageResult<Map<String, Object>>> list(@RequestParam(defaultValue = "1") long page,
                                                        @RequestParam(defaultValue = "20") long size,
                                                        @RequestParam(required = false) String category,
                                                        @RequestParam(required = false) String status,
                                                        @RequestParam(required = false) String search,
                                                        @RequestParam(name = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                                        @RequestParam(name = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        Long uid = CurrentUserHolder.require().getId();
        return Result.ok(service.list(uid, category, status, search, from, to, page, size));
    }

    @GetMapping("/messages/{id}")
    public Result<Map<String, Object>> detail(@PathVariable Long id) {
        Long uid = CurrentUserHolder.require().getId();
        return Result.ok(service.detailAndMarkRead(id, uid));
    }

    @PostMapping("/messages/{id}/_read")
    public Result<Void> read(@PathVariable Long id) {
        service.markRead(id, CurrentUserHolder.require().getId());
        return Result.ok();
    }

    @PostMapping("/messages/{id}/_unread")
    public Result<Void> unread(@PathVariable Long id) {
        service.markUnread(id, CurrentUserHolder.require().getId());
        return Result.ok();
    }

    @PostMapping("/messages/{id}/_archive")
    public Result<Void> archive(@PathVariable Long id) {
        service.archive(id, CurrentUserHolder.require().getId());
        return Result.ok();
    }

    @PostMapping("/messages/{id}/_delete")
    public Result<Void> delete(@PathVariable Long id) {
        service.delete(id, CurrentUserHolder.require().getId());
        return Result.ok();
    }

    @PostMapping("/messages/_batch-read")
    public Result<Map<String, Object>> batchRead(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<Object> raw = (List<Object>) body.getOrDefault("ids", List.of());
        List<Long> ids = raw.stream().map(o -> Long.valueOf(o.toString())).toList();
        int n = service.batchRead(ids, CurrentUserHolder.require().getId());
        return Result.ok(Map.of("updated", n));
    }

    @PostMapping("/messages/_read-all")
    public Result<Map<String, Object>> readAll(@RequestBody(required = false) Map<String, Object> body) {
        String category = body == null ? null : (String) body.get("category");
        int n = service.readAll(CurrentUserHolder.require().getId(), category);
        return Result.ok(Map.of("updated", n));
    }

    @GetMapping("/inbox/unread-count")
    public Result<Map<String, Object>> unreadCount() {
        Long uid = CurrentUserHolder.require().getId();
        return Result.ok(service.unreadCount(uid));
    }

    @GetMapping("/stream")
    @Operation(summary = "消息实时流")
    public SseEmitter stream() {
        Long uid = CurrentUserHolder.require().getId();
        return pushService.subscribe(uid);
    }
}
