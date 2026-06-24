package cn.chocwell.inpatient.his.adapter.impl;

import cn.chocwell.inpatient.his.adapter.ISsoConnector;
import cn.chocwell.inpatient.his.adapter.SsoVerifyResult;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * 默认禁用实现：未配置真实 SSO adapter 时，不接受任何票据。
 */
@Component
@ConditionalOnProperty(name = "chocwell.his.enable-real-his", havingValue = "false", matchIfMissing = true)
public class SsoConnectorUnavailable implements ISsoConnector {
    private static final String MESSAGE = "真实 SSO adapter 未接入，不能校验票据";

    @Override
    public SsoVerifyResult verifyTicket(String ticket) {
        return SsoVerifyResult.invalid(MESSAGE);
    }

    @Override
    public String calcSignHash(String ticket, String payload) {
        throw new IllegalStateException(MESSAGE);
    }
}
