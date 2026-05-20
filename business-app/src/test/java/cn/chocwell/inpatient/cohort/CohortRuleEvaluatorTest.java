package cn.chocwell.inpatient.cohort;

import cn.chocwell.inpatient.cohort.entity.CohortRuleCondition;
import cn.chocwell.inpatient.cohort.service.CohortRuleEvaluator;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CohortRuleEvaluatorTest {

    /** 简单 stub：拦截所有 queryForList(String, Class<T>, Object...) 调用 */
    static class StubJdbc extends JdbcTemplate {
        boolean throwOnQuery = false;
        List<Long> result = List.of();
        String lastSql;

        @Override
        @SuppressWarnings("unchecked")
        public <T> List<T> queryForList(String sql, Class<T> elementType, Object... args) {
            this.lastSql = sql;
            if (throwOnQuery) throw new RuntimeException("boom");
            return (List<T>) result;
        }

        @Override
        public <T> List<T> query(String sql, RowMapper<T> rowMapper, Object... args) {
            return List.of();
        }
    }

    @Test
    void evaluateEmptyReturnsEmpty() {
        var t = new StubJdbc();
        var ev = new CohortRuleEvaluator(t);
        assertTrue(ev.evaluate(null).isEmpty());
        assertTrue(ev.evaluate(List.of()).isEmpty());
        assertNull(t.lastSql);
    }

    @Test
    void supportedFieldsExposed() {
        assertTrue(CohortRuleEvaluator.SUPPORTED_FIELDS.contains("dept"));
        assertTrue(CohortRuleEvaluator.SUPPORTED_FIELDS.contains("lab"));
        assertTrue(CohortRuleEvaluator.SUPPORTED_FIELDS.contains("med"));
        assertTrue(CohortRuleEvaluator.SUPPORTED_FIELDS.contains("age"));
        assertTrue(CohortRuleEvaluator.SUPPORTED_FIELDS.contains("gender"));
        assertFalse(CohortRuleEvaluator.SUPPORTED_FIELDS.contains("tag"));
        assertEquals(5, CohortRuleEvaluator.SUPPORTED_FIELDS.size());
    }

    @Test
    void unsupportedFieldStillRunsAndReturns() {
        var t = new StubJdbc();
        t.result = List.of(99L);
        var ev = new CohortRuleEvaluator(t);

        CohortRuleCondition c = new CohortRuleCondition();
        c.setField("tag");
        c.setOperator("=");
        c.setValueJson("\"sepsis\"");
        c.setLogicOp("AND");
        c.setSortOrder(0);

        var ids = ev.evaluate(List.of(c));
        assertEquals(List.of(99L), ids);
    }

    @Test
    void deptByNameProducesJoinSql() {
        var t = new StubJdbc();
        t.result = List.of(7L);
        var ev = new CohortRuleEvaluator(t);

        CohortRuleCondition c = new CohortRuleCondition();
        c.setField("dept");
        c.setOperator("=");
        c.setValueJson("\"心内 ICU\"");
        c.setLogicOp("AND");
        c.setSortOrder(0);

        var ids = ev.evaluate(List.of(c));
        assertEquals(List.of(7L), ids);
        assertNotNull(t.lastSql);
        assertTrue(t.lastSql.contains("iam_dept"));
    }

    @Test
    void jdbcFailureGracefulFallback() {
        var t = new StubJdbc();
        t.throwOnQuery = true;
        var ev = new CohortRuleEvaluator(t);

        CohortRuleCondition c = new CohortRuleCondition();
        c.setField("gender");
        c.setOperator("=");
        c.setValueJson("\"M\"");
        c.setLogicOp("AND");
        c.setSortOrder(0);

        var ids = ev.evaluate(List.of(c));
        assertNotNull(ids);
        assertTrue(ids.isEmpty());
    }
}
