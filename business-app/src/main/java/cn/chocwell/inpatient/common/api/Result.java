package cn.chocwell.inpatient.common.api;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * 统一响应包装。详见 docs/data-model.md §1.5。
 */
public class Result<T> {
    private int code;
    private String message;
    private T data;
    private String traceId;
    private OffsetDateTime serverTime;

    public Result() {}

    public Result(int code, String message, T data) {
        this.code = code;
        this.message = message;
        this.data = data;
        this.traceId = UUID.randomUUID().toString();
        this.serverTime = OffsetDateTime.now();
    }

    public static <T> Result<T> ok() {
        return new Result<>(ErrorCode.OK.getCode(), ErrorCode.OK.getDefaultMessage(), null);
    }

    public static <T> Result<T> ok(T data) {
        return new Result<>(ErrorCode.OK.getCode(), ErrorCode.OK.getDefaultMessage(), data);
    }

    public static <T> Result<T> error(ErrorCode ec, String message) {
        return new Result<>(ec.getCode(), message == null ? ec.getDefaultMessage() : message, null);
    }

    public static <T> Result<T> error(ErrorCode ec) {
        return error(ec, null);
    }

    public static <T> Result<T> error(int code, String message) {
        return new Result<>(code, message, null);
    }

    public int getCode() { return code; }
    public void setCode(int code) { this.code = code; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public T getData() { return data; }
    public void setData(T data) { this.data = data; }
    public String getTraceId() { return traceId; }
    public void setTraceId(String traceId) { this.traceId = traceId; }
    public OffsetDateTime getServerTime() { return serverTime; }
    public void setServerTime(OffsetDateTime serverTime) { this.serverTime = serverTime; }
}
