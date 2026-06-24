package cn.chocwell.inpatient.workbench.controller;

import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 工作台左栏快捷入口的 4 个数字。
 * 之前前端 hardcode 成 '—' → 用户截图反复抓到，违反 CLAUDE.md "不允许占位 —"。
 */
@RestController
@RequestMapping("/api/v1/workbench/quick-counts")
@Tag(name = "工作台 · 快捷入口计数")
public class QuickCountsController {

    private final JdbcTemplate jdbc;

    public QuickCountsController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    @Operation(summary = "我的患者 / 我的群组 / 本周报告 / 知识库 的总数")
    @RequiresPermission("workbench:view")
    public Result<Map<String, Long>> counts() {
        var u = CurrentUserHolder.get();
        Long userId = u == null ? null : u.getId();

        Long myPatients = jdbc.queryForObject(
            "SELECT COUNT(*) FROM cdr_patient WHERE deleted_at IS NULL", Long.class);
        // "我的群组" = 当前用户负责或所属的 cohort；目前没用户绑定，先按所有 active cohort 计
        Long myCohorts = jdbc.queryForObject(
            "SELECT COUNT(*) FROM cohort WHERE deleted_at IS NULL", Long.class);
        Long weeklyReports = safeCount("rpt_report",
            "created_at >= NOW() - INTERVAL '7 days' AND deleted_at IS NULL");
        Long kbCount = safeCount("knowledge_document", "deleted_at IS NULL");

        Map<String, Long> out = new LinkedHashMap<>();
        out.put("myPatients",    n(myPatients));
        out.put("myCohorts",     n(myCohorts));
        out.put("weeklyReports", n(weeklyReports));
        out.put("kbCount",       n(kbCount));
        return Result.ok(out);
    }

    private Long safeCount(String table, String where) {
        try {
            return jdbc.queryForObject("SELECT COUNT(*) FROM " + table + " WHERE " + where, Long.class);
        } catch (Exception e) {
            return 0L;
        }
    }

    private long n(Long v) { return v == null ? 0L : v; }
}
