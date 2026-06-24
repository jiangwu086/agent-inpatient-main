package cn.chocwell.inpatient.common.api;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.BindException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(BusinessException.class)
    public Result<Void> handleBusiness(BusinessException ex, HttpServletResponse resp) {
        ErrorCode ec = ex.getErrorCode();
        resp.setStatus(ec.getHttpStatus());
        return Result.error(ec.getCode(), ex.getMessage());
    }

    @ExceptionHandler({MethodArgumentNotValidException.class, BindException.class,
            ConstraintViolationException.class, HttpMessageNotReadableException.class,
            MissingServletRequestParameterException.class})
    public Result<Void> handleValidation(Exception ex, HttpServletResponse resp) {
        resp.setStatus(ErrorCode.VALIDATION.getHttpStatus());
        String msg = ex.getMessage();
        if (ex instanceof MethodArgumentNotValidException manve) {
            var fe = manve.getBindingResult().getFieldError();
            if (fe != null) {
                msg = fe.getField() + ": " + fe.getDefaultMessage();
            }
        }
        return Result.error(ErrorCode.VALIDATION.getCode(), msg);
    }

    @ExceptionHandler(NoHandlerFoundException.class)
    public Result<Void> handleNotFound(NoHandlerFoundException ex, HttpServletResponse resp) {
        resp.setStatus(404);
        return Result.error(ErrorCode.NOT_FOUND);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public Result<Void> handleResourceNotFound(NoResourceFoundException ex, HttpServletResponse resp) {
        resp.setStatus(404);
        return Result.error(ErrorCode.NOT_FOUND);
    }

    /**
     * 路径变量类型不匹配（如 @PathVariable Long id 收到非数字字符串）
     * 返回 404 而非 500，因为这通常意味着资源不存在（前端 ID 体系与后端不一致）。
     * 前端 client.ts 对 GET 的 404 会静默回退到 mock，避免污染 UI。
     */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public Result<Void> handleTypeMismatch(MethodArgumentTypeMismatchException ex,
                                           HttpServletResponse resp) {
        resp.setStatus(404);
        return Result.error(ErrorCode.NOT_FOUND, "资源不存在或 ID 格式不支持");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public Result<Void> handleMethodNotAllowed(HttpRequestMethodNotSupportedException ex,
                                               HttpServletResponse resp) {
        resp.setStatus(405);
        return Result.error(ErrorCode.METHOD_NOT_ALLOWED, ex.getMessage());
    }

    @ExceptionHandler(Exception.class)
    public Result<Void> handleUnknown(Exception ex, HttpServletResponse resp) {
        log.error("unhandled exception", ex);
        resp.setStatus(ErrorCode.SYSTEM.getHttpStatus());
        return Result.error(ErrorCode.SYSTEM, ex.getMessage());
    }
}
