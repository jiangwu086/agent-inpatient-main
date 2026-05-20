package cn.chocwell.inpatient.iam.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.iam.dto.DeptCreateRequest;
import cn.chocwell.inpatient.iam.dto.DeptDetailDto;
import cn.chocwell.inpatient.iam.dto.DeptDto;
import cn.chocwell.inpatient.iam.dto.DeptUpdateRequest;
import cn.chocwell.inpatient.iam.entity.Dept;
import cn.chocwell.inpatient.iam.entity.DeptBusinessStat;
import cn.chocwell.inpatient.iam.entity.DeptExt;
import cn.chocwell.inpatient.iam.mapper.*;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class DeptService {
    private final DeptMapper deptMapper;
    private final DeptExtMapper deptExtMapper;
    private final DeptBusinessStatMapper statMapper;
    private final IdGenerator idGen;

    public DeptService(DeptMapper deptMapper, DeptExtMapper deptExtMapper,
                       DeptBusinessStatMapper statMapper, IdGenerator idGen) {
        this.deptMapper = deptMapper;
        this.deptExtMapper = deptExtMapper;
        this.statMapper = statMapper;
        this.idGen = idGen;
    }

    public List<DeptDto> tree() {
        List<Map<String, Object>> rows = deptMapper.listDeptsWithExt();
        Map<Long, DeptDto> idMap = new LinkedHashMap<>();
        for (Map<String, Object> r : rows) {
            DeptDto d = rowToDto(r);
            idMap.put(d.getId(), d);
        }
        List<DeptDto> roots = new ArrayList<>();
        for (DeptDto d : idMap.values()) {
            if (d.getParentId() == null) {
                roots.add(d);
            } else {
                DeptDto p = idMap.get(d.getParentId());
                if (p != null) {
                    if (p.getChildren() == null) p.setChildren(new ArrayList<>());
                    p.getChildren().add(d);
                } else {
                    roots.add(d);
                }
            }
        }
        return roots;
    }

    public DeptDetailDto detail(Long id) {
        Map<String, Object> row = deptMapper.selectDeptDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.IAM_DEPT_NOT_FOUND);
        DeptDetailDto d = new DeptDetailDto();
        fillDto(d, row);
        d.setStaffCount(deptMapper.countStaffByDeptId(id));

        // 近 7 天业务量
        LocalDate today = LocalDate.now();
        List<DeptBusinessStat> stats = statMapper.selectRange(id, today.minusDays(6), today);
        d.setWeeklyStats(stats.stream().map(s -> {
            DeptDetailDto.WeeklyStat w = new DeptDetailDto.WeeklyStat();
            w.setDate(s.getStatDate());
            w.setPrescriptions(s.getPrescriptions());
            w.setOrders(s.getOrders());
            w.setRounds(s.getRounds());
            w.setConsults(s.getConsults());
            return w;
        }).collect(Collectors.toList()));
        return d;
    }

    @Transactional
    public DeptDto create(DeptCreateRequest req) {
        QueryWrapper<Dept> qw = new QueryWrapper<Dept>().eq("code", req.getCode()).isNull("deleted_at");
        if (deptMapper.selectCount(qw) > 0) {
            throw new BusinessException(ErrorCode.IAM_DEPT_EXISTS);
        }
        Dept d = new Dept();
        d.setId(idGen.nextId());
        d.setTenantId(1L);
        d.setCode(req.getCode());
        d.setName(req.getName());
        d.setParentId(req.getParentId());
        d.setSortOrder(req.getSortOrder() == null ? 100 : req.getSortOrder());
        d.setLevel(1);
        d.setPath("/" + d.getId() + "/");
        d.setSource("manual");
        if (req.getParentId() != null) {
            Dept p = deptMapper.selectById(req.getParentId());
            if (p == null) throw new BusinessException(ErrorCode.IAM_DEPT_NOT_FOUND, "上级科室不存在");
            d.setLevel(p.getLevel() + 1);
            d.setPath(p.getPath() + d.getId() + "/");
        }
        deptMapper.insert(d);

        DeptExt ext = new DeptExt();
        ext.setDeptId(d.getId());
        ext.setKind(req.getKind() == null ? "unit" : req.getKind());
        ext.setHisCode(req.getHisCode());
        ext.setManagerUserId(req.getManagerUserId());
        ext.setPharmacistInChargeUserId(req.getPharmacistInChargeUserId());
        ext.setPhone(req.getPhone());
        ext.setLocation(req.getLocation());
        ext.setBedCount(req.getBedCount());
        ext.setStatus("active");
        deptExtMapper.upsert(ext);

        return detail(d.getId());
    }

    @Transactional
    public DeptDto update(Long id, DeptUpdateRequest req) {
        Dept d = deptMapper.selectById(id);
        if (d == null) throw new BusinessException(ErrorCode.IAM_DEPT_NOT_FOUND);
        if (req.getName() != null) d.setName(req.getName());
        if (req.getSortOrder() != null) d.setSortOrder(req.getSortOrder());
        deptMapper.updateById(d);

        DeptExt ext = new DeptExt();
        ext.setDeptId(id);
        ext.setKind(req.getKind());
        ext.setHisCode(req.getHisCode());
        ext.setManagerUserId(req.getManagerUserId());
        ext.setPharmacistInChargeUserId(req.getPharmacistInChargeUserId());
        ext.setPhone(req.getPhone());
        ext.setLocation(req.getLocation());
        ext.setBedCount(req.getBedCount());
        ext.setStatus(req.getStatus());
        deptExtMapper.upsert(ext);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        Dept d = deptMapper.selectById(id);
        if (d == null) throw new BusinessException(ErrorCode.IAM_DEPT_NOT_FOUND);
        QueryWrapper<Dept> childq = new QueryWrapper<Dept>().eq("parent_id", id).isNull("deleted_at");
        if (deptMapper.selectCount(childq) > 0) {
            throw new BusinessException(ErrorCode.IAM_DEPT_HAS_CHILDREN);
        }
        deptMapper.deleteById(id);
    }

    public DeptDetailDto stats(Long id) {
        return detail(id);
    }

    private DeptDto rowToDto(Map<String, Object> r) {
        DeptDto d = new DeptDto();
        fillDto(d, r);
        return d;
    }

    @SuppressWarnings("unchecked")
    private void fillDto(DeptDto d, Map<String, Object> r) {
        d.setId(((Number) r.get("id")).longValue());
        Object pid = r.get("parentId");
        d.setParentId(pid == null ? null : ((Number) pid).longValue());
        d.setCode((String) r.get("code"));
        d.setName((String) r.get("name"));
        Object lv = r.get("level");
        d.setLevel(lv == null ? null : ((Number) lv).intValue());
        d.setPath((String) r.get("path"));
        d.setKind((String) r.get("kind"));
        d.setHisCode((String) r.get("hisCode"));
        d.setManagerName((String) r.get("managerName"));
        d.setPharmacistInChargeName((String) r.get("pharmacistInChargeName"));
        d.setPhone((String) r.get("phone"));
        d.setLocation((String) r.get("location"));
        Object bc = r.get("bedCount");
        d.setBedCount(bc == null ? null : ((Number) bc).intValue());
        d.setStatus((String) r.get("status"));
        Object sc = r.get("staffCount");
        d.setStaffCount(sc == null ? null : ((Number) sc).intValue());
        Object ca = r.get("createdAt");
        if (ca instanceof OffsetDateTime) d.setCreatedAt((OffsetDateTime) ca);
        Object la = r.get("lastModifiedAt");
        if (la instanceof OffsetDateTime) d.setLastModifiedAt((OffsetDateTime) la);
        d.setSource((String) r.get("source"));
        d.setSourceSystem((String) r.get("sourceSystem"));
        d.setSourceId((String) r.get("sourceId"));
    }
}
