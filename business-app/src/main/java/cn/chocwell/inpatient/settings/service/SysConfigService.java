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

    public SysConfigService(SysConfigMapper mapper, CryptoUtil crypto, ObjectMapper om) {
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
        String stored = encrypted ? crypto.encrypt(json) : json;
        OffsetDateTime now = OffsetDateTime.now();
        Long uid = CurrentUserHolder.get() == null ? null : CurrentUserHolder.get().getId();
        if (c == null) {
            c = new SysConfig();
            c.setSection(section);
            c.setConfigKey(key);
            c.setValueJson(stored);
            c.setEncrypted(encrypted);
            c.setVersionNum(0);
            c.setDescription(description);
            c.setUpdatedBy(uid);
            c.setUpdatedAt(now);
            c.setCreatedAt(now);
            c.setOrgId(1L);
            mapper.insert(c);
        } else {
            c.setValueJson(stored);
            c.setEncrypted(encrypted);
            c.setVersionNum((c.getVersionNum() == null ? 0 : c.getVersionNum()) + 1);
            if (description != null) c.setDescription(description);
            c.setUpdatedBy(uid);
            c.setUpdatedAt(now);
            mapper.updateById(c);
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
