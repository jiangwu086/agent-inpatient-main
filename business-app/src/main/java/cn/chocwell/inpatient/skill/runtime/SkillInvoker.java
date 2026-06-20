package cn.chocwell.inpatient.skill.runtime;

import cn.chocwell.inpatient.connector.runtime.CredentialVault;
import cn.chocwell.inpatient.connector.runtime.HttpFetcher;
import cn.chocwell.inpatient.skill.entity.Skill;
import cn.chocwell.inpatient.skill.entity.SkillInvocation;
import cn.chocwell.inpatient.skill.mapper.SkillInvocationMapper;
import cn.chocwell.inpatient.skill.mapper.SkillMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Skill 运行时调用器（Phase 1）。
 *
 * 支持的 skillType：
 *   - external_api : 调外部 REST 接口（最常见 · HIS 实时查询）
 *   - webhook      : 与 external_api 类似，但 invocationMode 默认 async
 *
 * 入参：skillId + variables（agent 传入的 inputSchema 对应数据，用于 {{var}} 占位替换）
 * 出参：原始响应 + 解析的 JSON + 是否成功 + 耗时
 *
 * Phase 2 升级：
 *   - 接 agent 编排引擎，让 agent 节点直接 invoke
 *   - 按 outputSchema 验证返回
 *   - 失败重试（按 retry_count）
 *   - 与 ai-engine 对接（function_call / rag 类型）
 */
@Service
public class SkillInvoker {
    private final SkillMapper skillMapper;
    private final SkillInvocationMapper invocationMapper;
    private final HttpFetcher fetcher;
    private final CredentialVault vault;
    private final ObjectMapper json = new ObjectMapper();

    public SkillInvoker(SkillMapper skillMapper,
                        SkillInvocationMapper invocationMapper,
                        HttpFetcher fetcher,
                        CredentialVault vault) {
        this.skillMapper = skillMapper;
        this.invocationMapper = invocationMapper;
        this.fetcher = fetcher;
        this.vault = vault;
    }

    public InvokeResult invoke(Long skillId, Map<String, Object> vars) {
        Skill s = skillMapper.selectById(skillId);
        if (s == null) return InvokeResult.failed("skill not found");
        if (!"external_api".equalsIgnoreCase(s.getSkillType())
            && !"external_async_api".equalsIgnoreCase(s.getSkillType())
            && !"webhook".equalsIgnoreCase(s.getSkillType())) {
            return InvokeResult.failed("skillType=" + s.getSkillType() + " not yet supported by runtime");
        }
        long start = System.currentTimeMillis();
        InvokeResult result;
        if ("external_async_api".equalsIgnoreCase(s.getSkillType())) {
            result = invokeExternalAsync(s, vars, start);
        } else {
            result = invokeSimpleHttp(s, vars, start);
        }

        // 写 skill_invocation 审计
        try {
            SkillInvocation inv = new SkillInvocation();
            inv.setId(System.currentTimeMillis() * 1000L + (long)(Math.random() * 1000));
            inv.setInvocationId(UUID.randomUUID());
            inv.setSkillId(skillId);
            OffsetDateTime now = OffsetDateTime.now();
            inv.setInvokedAt(now);
            inv.setTimeoutAt(now.plusSeconds(s.getTimeoutSeconds() == null ? 30 : s.getTimeoutSeconds()));
            inv.setDurationMs(result.durationMs());
            inv.setStatus(result.ok() ? "completed" : "failed");
            inv.setHttpStatus(result.statusCode());
            inv.setErrorMessage(result.error());
            inv.setInputJson(buildBody(vars));
            inv.setOutputJson(buildOutputAuditBody(result));
            invocationMapper.insertFull(inv);
            result = result.withInvocationDbId(inv.getId());
        } catch (Exception e) { /* 审计失败不阻塞 */ }

        return result;
    }

    private InvokeResult invokeSimpleHttp(Skill s, Map<String, Object> vars, long start) {
        String url = interpolate(s.getEndpointUrl(), vars);
        String method = s.getInvocationMode() != null && s.getInvocationMode().contains("post") ? "POST" : "GET";
        String body = method.equals("POST") ? buildBody(vars) : null;

        // 认证：authMethod 是名字，authRef 存的是加密后的 token / config
        String authType = s.getAuthMethod() == null ? "none" : s.getAuthMethod().toLowerCase();
        String authToken = vault.decrypt(s.getAuthRef());

        HttpFetcher.Request req = new HttpFetcher.Request(
            url, method, new HashMap<>(), body,
            authType, authToken, null,
            s.getTimeoutSeconds() == null ? 30 : s.getTimeoutSeconds()
        );
        HttpFetcher.Result r = fetcher.fetch(req);

        return new InvokeResult(
            r.ok(), r.statusCode(), r.rawBody(), r.error(), System.currentTimeMillis() - start, null, null
        );
    }

    private InvokeResult invokeExternalAsync(Skill s, Map<String, Object> vars, long start) {
        String submitUrl = interpolate(s.getEndpointUrl(), vars);
        if (submitUrl == null || submitUrl.isBlank()) {
            return InvokeResult.failed("endpointUrl is required for external_async_api");
        }
        String authType = s.getAuthMethod() == null ? "none" : s.getAuthMethod().toLowerCase();
        String authToken = vault.decrypt(s.getAuthRef());
        int timeoutSec = s.getTimeoutSeconds() == null ? 300 : s.getTimeoutSeconds();
        Map<String, String> headers = new HashMap<>();
        headers.put("Idempotency-Key", idempotencyKey(vars));

        HttpFetcher.Result accepted = fetcher.fetch(new HttpFetcher.Request(
            submitUrl, "POST", headers, buildBody(vars),
            authType, authToken, null, timeoutSec
        ));
        if (!accepted.ok()) {
            return new InvokeResult(false, accepted.statusCode(), accepted.rawBody(), accepted.error(), System.currentTimeMillis() - start, null, null);
        }

        String runId = accepted.parsedJson() == null ? "" : accepted.parsedJson().path("external_run_id").asText("");
        if (runId.isBlank()) {
            return new InvokeResult(false, accepted.statusCode(), accepted.rawBody(),
                "external_run_id missing in accepted response", System.currentTimeMillis() - start, null, null);
        }

        String pollUrl = submitUrl.endsWith("/") ? submitUrl + runId : submitUrl + "/" + runId;
        long deadline = System.currentTimeMillis() + timeoutSec * 1000L;
        HttpFetcher.Result last = accepted;
        while (System.currentTimeMillis() < deadline) {
            last = fetcher.fetch(new HttpFetcher.Request(
                pollUrl, "GET", new HashMap<>(), null,
                authType, authToken, null, Math.max(5, Math.min(30, timeoutSec))
            ));
            if (!last.ok()) {
                return new InvokeResult(false, last.statusCode(), last.rawBody(), last.error(), System.currentTimeMillis() - start, null, runId);
            }
            String outerStatus = last.parsedJson() == null ? "" : last.parsedJson().path("status").asText("");
            String resultStatus = last.parsedJson() == null ? "" : last.parsedJson().path("result").path("status").asText("");
            if (isTerminal(outerStatus) || isTerminal(resultStatus)) {
                boolean ok = "succeeded".equalsIgnoreCase(outerStatus) || "completed".equalsIgnoreCase(resultStatus);
                String err = ok ? null : extractError(last);
                return new InvokeResult(ok, last.statusCode(), last.rawBody(), err, System.currentTimeMillis() - start, null, runId);
            }
            try {
                Thread.sleep(1500L);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return new InvokeResult(false, last.statusCode(), last.rawBody(), "interrupted while polling external skill", System.currentTimeMillis() - start, null, runId);
            }
        }
        return new InvokeResult(false, last.statusCode(), last.rawBody(), "external skill polling timeout", System.currentTimeMillis() - start, null, runId);
    }

    private boolean isTerminal(String status) {
        if (status == null) return false;
        return switch (status.toLowerCase()) {
            case "succeeded", "failed", "expired", "cancelled", "completed" -> true;
            default -> false;
        };
    }

    private String extractError(HttpFetcher.Result r) {
        if (r.parsedJson() == null) return r.error();
        String msg = r.parsedJson().path("error").asText("");
        if (!msg.isBlank()) return msg;
        msg = r.parsedJson().path("result").path("error_message").asText("");
        return msg.isBlank() ? r.error() : msg;
    }

    @SuppressWarnings("unchecked")
    private String idempotencyKey(Map<String, Object> vars) {
        Object options = vars == null ? null : vars.get("options");
        if (options instanceof Map<?, ?> m) {
            Object clientRef = m.get("client_reference_id");
            if (clientRef != null && !String.valueOf(clientRef).isBlank()) return String.valueOf(clientRef);
        }
        Object input = vars == null ? null : vars.get("input");
        if (input instanceof Map<?, ?> m) {
            Object jobId = m.get("job_id");
            if (jobId != null && !String.valueOf(jobId).isBlank()) return String.valueOf(jobId);
        }
        try {
            return "skill-" + json.writeValueAsString(vars).hashCode();
        } catch (Exception e) {
            return "skill-" + UUID.randomUUID();
        }
    }

    private String interpolate(String tpl, Map<String, Object> vars) {
        if (tpl == null || vars == null || vars.isEmpty()) return tpl;
        String out = tpl;
        for (var e : vars.entrySet()) {
            out = out.replace("{{" + e.getKey() + "}}", e.getValue() == null ? "" : String.valueOf(e.getValue()))
                     .replace("{" + e.getKey() + "}", e.getValue() == null ? "" : String.valueOf(e.getValue()));
        }
        return out;
    }

    private String buildBody(Map<String, Object> vars) {
        try {
            return json.writeValueAsString(vars == null ? new LinkedHashMap<>() : vars);
        } catch (Exception e) {
            return "{}";
        }
    }

    private String buildOutputAuditBody(InvokeResult result) {
        try {
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("ok", result.ok());
            out.put("statusCode", result.statusCode());
            out.put("durationMs", result.durationMs());
            out.put("externalRunId", result.externalRunId());
            out.put("error", result.error());
            if (result.rawBody() != null && !result.rawBody().isBlank()) {
                try {
                    out.put("body", json.readTree(result.rawBody()));
                } catch (Exception ignored) {
                    out.put("rawBody", result.rawBody());
                }
            }
            return json.writeValueAsString(out);
        } catch (Exception e) {
            return "{}";
        }
    }

    public record InvokeResult(
        boolean ok,
        int statusCode,
        String rawBody,
        String error,
        long durationMs,
        Long invocationDbId,
        String externalRunId
    ) {
        public static InvokeResult failed(String msg) {
            return new InvokeResult(false, 0, null, msg, 0, null, null);
        }

        public InvokeResult withInvocationDbId(Long id) {
            return new InvokeResult(ok, statusCode, rawBody, error, durationMs, id, externalRunId);
        }
    }
}
