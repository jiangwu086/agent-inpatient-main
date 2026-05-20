package cn.chocwell.inpatient.settings.controller;

import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.settings.entity.SysUnitDictionary;
import cn.chocwell.inpatient.settings.mapper.SysDictMapper;
import cn.chocwell.inpatient.settings.mapper.SysUnitDictionaryMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 字典查询 API（B7）。
 *
 * <p>units / observation-codes / atc 三类只读字典。
 */
@RestController
@RequestMapping("/api/v1/settings/dict")
@Tag(name = "管理后台 · 字典")
public class SysDictController {

    private final SysUnitDictionaryMapper unitMapper;
    private final SysDictMapper dictMapper;

    public SysDictController(SysUnitDictionaryMapper unitMapper, SysDictMapper dictMapper) {
        this.unitMapper = unitMapper;
        this.dictMapper = dictMapper;
    }

    @GetMapping("/units")
    @Operation(summary = "单位字典")
    @RequiresPermission("system:settings_manage")
    public Result<List<SysUnitDictionary>> units(@RequestParam(required = false) String category) {
        QueryWrapper<SysUnitDictionary> q = new QueryWrapper<>();
        if (category != null && !category.isBlank()) q.eq("category", category);
        q.orderByAsc("category", "code");
        return Result.ok(unitMapper.selectList(q));
    }

    @GetMapping("/observation-codes")
    @Operation(summary = "观察项 code 字典（LOINC / 危急范围）")
    @RequiresPermission("system:settings_manage")
    public Result<List<Map<String, Object>>> observationCodes(@RequestParam(required = false) String category,
                                                              @RequestParam(defaultValue = "500") int limit) {
        int lim = Math.min(2000, Math.max(1, limit));
        return Result.ok(dictMapper.observationCodes(category, lim));
    }

    @GetMapping("/atc")
    @Operation(summary = "ATC 药物分类字典")
    @RequiresPermission("system:settings_manage")
    public Result<List<Map<String, Object>>> atc(@RequestParam(required = false) Boolean antibioticOnly,
                                                 @RequestParam(defaultValue = "1000") int limit) {
        int lim = Math.min(5000, Math.max(1, limit));
        return Result.ok(dictMapper.atc(Boolean.TRUE.equals(antibioticOnly), lim));
    }
}
