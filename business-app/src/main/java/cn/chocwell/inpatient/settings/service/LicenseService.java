package cn.chocwell.inpatient.settings.service;

import cn.chocwell.inpatient.settings.entity.SysLicense;
import cn.chocwell.inpatient.settings.mapper.SysLicenseMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;

import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class LicenseService {
    private final SysLicenseMapper mapper;

    public LicenseService(SysLicenseMapper mapper) {
        this.mapper = mapper;
    }

    public Map<String, Object> current() {
        SysLicense l = mapper.selectOne(new QueryWrapper<SysLicense>()
                .eq("status", "active").orderByDesc("id").last("LIMIT 1"));
        Map<String, Object> m = new LinkedHashMap<>();
        if (l == null) {
            m.put("organization", "未授权");
            m.put("licenseNo", "");
            m.put("issuedAt", null);
            m.put("expiresAt", null);
            m.put("maxUsers", 0);
            m.put("currentUsers", 0);
            m.put("modules", java.util.List.of());
            m.put("daysRemaining", 0);
            m.put("status", "unlicensed");
            return m;
        }
        m.put("organization", l.getOrganization());
        m.put("licenseNo", l.getLicenseKeyHash() == null ? "" : l.getLicenseKeyHash().substring(0, Math.min(8, l.getLicenseKeyHash().length())));
        m.put("issuedAt", l.getIssuedAt());
        m.put("expiresAt", l.getExpiresAt());
        m.put("maxUsers", l.getBedCount());
        m.put("currentUsers", 0);
        m.put("modules", l.getModuleCodesJson());
        long days = l.getExpiresAt() == null ? 0 : ChronoUnit.DAYS.between(LocalDate.now(), l.getExpiresAt());
        m.put("daysRemaining", days);
        m.put("status", l.getStatus());
        return m;
    }

    public boolean verify(String licenseKey) {
        if (licenseKey == null || licenseKey.isBlank()) return false;
        SysLicense l = mapper.selectOne(new QueryWrapper<SysLicense>().eq("status", "active").orderByDesc("id").last("LIMIT 1"));
        if (l == null) return false;
        return hash(licenseKey).equalsIgnoreCase(l.getLicenseKeyHash());
    }

    public static String hash(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(s.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
