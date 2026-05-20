package cn.chocwell.inpatient.common;

import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ResultTest {
    @Test
    void okResult() {
        Result<String> r = Result.ok("hi");
        assertEquals(0, r.getCode());
        assertEquals("hi", r.getData());
        assertNotNull(r.getTraceId());
    }

    @Test
    void errorResult() {
        Result<Void> r = Result.error(ErrorCode.NOT_FOUND);
        assertEquals(ErrorCode.NOT_FOUND.getCode(), r.getCode());
    }

    @Test
    void pageResultTotalPages() {
        PageResult<String> p = PageResult.of(List.of("a"), 100, 1, 20);
        assertEquals(5, p.getTotalPages());
        assertEquals(1, p.getPage());
    }
}
