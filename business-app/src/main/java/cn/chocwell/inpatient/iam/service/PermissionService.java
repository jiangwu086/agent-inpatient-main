package cn.chocwell.inpatient.iam.service;

import cn.chocwell.inpatient.iam.dto.PermissionDto;
import cn.chocwell.inpatient.iam.entity.Permission;
import cn.chocwell.inpatient.iam.mapper.PermissionMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class PermissionService {
    private final PermissionMapper mapper;

    public PermissionService(PermissionMapper mapper) {
        this.mapper = mapper;
    }

    public List<PermissionDto> listAll() {
        QueryWrapper<Permission> qw = new QueryWrapper<Permission>().orderByAsc("module", "code");
        return mapper.selectList(qw).stream().map(this::toDto).collect(Collectors.toList());
    }

    public Map<String, List<PermissionDto>> listByCategory() {
        Map<String, List<PermissionDto>> grouped = new LinkedHashMap<>();
        for (PermissionDto p : listAll()) {
            String key = p.getCategory() == null ? (p.getGroup() == null ? "uncategorized" : p.getGroup()) : p.getCategory();
            grouped.computeIfAbsent(key, k -> new java.util.ArrayList<>()).add(p);
        }
        return grouped;
    }

    public PermissionDto toDto(Permission e) {
        PermissionDto d = new PermissionDto();
        d.setCode(e.getCode());
        d.setName(e.getName());
        d.setDescription(e.getDescription());
        d.setCategory(e.getCategory());
        d.setGroup(e.getGroupName() != null ? e.getGroupName() : e.getModule());
        d.setRisk(e.getRisk());
        return d;
    }
}
