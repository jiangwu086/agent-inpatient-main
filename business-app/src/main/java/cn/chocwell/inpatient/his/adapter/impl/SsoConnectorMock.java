package cn.chocwell.inpatient.his.adapter.impl;

import cn.chocwell.inpatient.his.adapter.ISsoConnector;
import cn.chocwell.inpatient.his.adapter.SsoVerifyResult;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.util.HexFormat;

/**
 * SSO 票据 mock：约定凡是非空 ticket 都视为有效，并把当前用户回填。
 * 真实场景由 ad_ldap/oauth2 厂商 adapter 替换。
 */
@Component
@ConditionalOnProperty(name = "chocwell.his.enable-real-his", havingValue = "false", matchIfMissing = true)
public class SsoConnectorMock implements ISsoConnector {

    @Override
    public SsoVerifyResult verifyTicket(String ticket) {
        if (ticket == null || ticket.isBlank()) {
            return SsoVerifyResult.invalid("ticket 为空");
        }
        var cu = CurrentUserHolder.get();
        if (cu != null) {
            return SsoVerifyResult.ok(cu.getId(), cu.getUsername(), cu.getDisplayName());
        }
        // 兜底
        return SsoVerifyResult.ok(0L, "sso-user", "SSO 用户");
    }

    @Override
    public String calcSignHash(String ticket, String payload) {
        try {
            String iso = OffsetDateTime.now().toString();
            String src = (ticket == null ? "" : ticket) + "|" + (payload == null ? "" : payload) + "|" + iso;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] out = md.digest(src.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(out);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
