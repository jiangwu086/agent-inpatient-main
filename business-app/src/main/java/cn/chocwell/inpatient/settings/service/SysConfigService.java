package cn.chocwell.inpatient.settings.service;

import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.settings.entity.SysConfig;
import cn.chocwell.inpatient.settings.mapper.SysConfigMapper;
import cn.chocwell.inpatient.settings.util.CryptoUtil;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class SysConfigService {
    private final SysConfigMapper mapper;
    private final CryptoUtil crypto;
    private final ObjectMapper om;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    public SysConfigService(SysConfigMapper mapper, CryptoUtil crypto, ObjectMapper om,
                            org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.crypto = crypto;
        this.om = om;
    }

    /** 取 section 下所有配置（decrypted），key -> json node value (parsed) */
    public Map<String, Object> getSection(String section) {
        Map<String, Object> out = new LinkedHashMap<>();
        QueryWrapper<SysConfig> q = new QueryWrapper<SysConfig>().eq("section", section);
        for (SysConfig c : mapper.selectList(q)) {
            String raw = c.getValueJson();
            String plain = Boolean.TRUE.equals(c.getEncrypted()) ? crypto.decrypt(raw) : raw;
            try {
                Object v = om.readValue(plain, Object.class);
                out.put(c.getConfigKey(), v);
            } catch (Exception e) {
                out.put(c.getConfigKey(), plain);
            }
        }
        return out;
    }

    public Object getValue(String section, String key) {
        SysConfig c = findOne(section, key);
        if (c == null) return null;
        String raw = c.getValueJson();
        String plain = Boolean.TRUE.equals(c.getEncrypted()) ? crypto.decrypt(raw) : raw;
        try {
            return om.readValue(plain, Object.class);
        } catch (Exception e) {
            return plain;
        }
    }

    public Long getLong(String section, String key, long def) {
        Object v = getValue(section, key);
        if (v == null) return def;
        if (v instanceof Number n) return n.longValue();
        try {
            return Long.parseLong(v.toString());
        } catch (Exception e) {
            return def;
        }
    }

    @Transactional
    public void upsert(String section, String key, Object value, boolean encrypted, String description) {
        SysConfig c = findOne(section, key);
        String json;
        try {
            json = om.writeValueAsString(value);
        } catch (Exception e) {
            json = String.valueOf(value);
        }
        // 加密的值是 base64 string 不是 JSON，要包成 JSON string 才能存 jsonb
        String stored;
        if (encrypted) {
            try { stored = om.writeValueAsString(crypto.encrypt(json)); }
            catch (com.fasterxml.jackson.core.JsonProcessingException jpe) { stored = "\"" + crypto.encrypt(json).replace("\"","\\\"") + "\""; }
        } else {
            stored = json;
        }
        OffsetDateTime now = OffsetDateTime.now();
        Long uid = CurrentUserHolder.get() == null ? null : CurrentUserHolder.get().getId();
        // sys_config.value_json 是 jsonb，必须用原生 SQL + ?::jsonb cast
        if (c == null) {
            jdbc.update(
                "INSERT INTO sys_config (section, config_key, value_json, encrypted, version_num, " +
                "description, updated_by, updated_at, created_at, org_id) " +
                "VALUES (?, ?, ?::jsonb, ?, 0, ?, ?, ?, ?, 1)",
                section, key, stored, encrypted, description, uid, now, now);
        } else {
            int newVer = (c.getVersionNum() == null ? 0 : c.getVersionNum()) + 1;
            jdbc.update(
                "UPDATE sys_config SET value_json = ?::jsonb, encrypted = ?, version_num = ?, " +
                (description != null ? "description = ?, " : "") +
                "updated_by = ?, updated_at = ? WHERE id = ?",
                description != null
                    ? new Object[]{stored, encrypted, newVer, description, uid, now, c.getId()}
                    : new Object[]{stored, encrypted, newVer, uid, now, c.getId()});
        }
    }

    /** Bulk upsert a section. Map of key->value; encryptKeys 列表为需加密的 key 名。 */
    @Transactional
    public void upsertSection(String section, Map<String, Object> kv, java.util.Set<String> encryptKeys) {
        if (kv == null) return;
        for (Map.Entry<String, Object> e : kv.entrySet()) {
            boolean enc = encryptKeys != null && encryptKeys.contains(e.getKey());
            upsert(section, e.getKey(), e.getValue(), enc, null);
        }
    }

    private SysConfig findOne(String section, String key) {
        QueryWrapper<SysConfig> q = new QueryWrapper<SysConfig>()
                .eq("section", section).eq("config_key", key);
        return mapper.selectOne(q);
    }
}
