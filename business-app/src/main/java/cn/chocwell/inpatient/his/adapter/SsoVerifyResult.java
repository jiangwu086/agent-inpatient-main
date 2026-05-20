package cn.chocwell.inpatient.his.adapter;

import lombok.Data;

@Data
public class SsoVerifyResult {
    private boolean valid;
    private Long userId;
    private String username;
    private String displayName;
    private String errorMessage;

    public static SsoVerifyResult ok(Long uid, String username, String name) {
        SsoVerifyResult r = new SsoVerifyResult();
        r.valid = true;
        r.userId = uid;
        r.username = username;
        r.displayName = name;
        return r;
    }

    public static SsoVerifyResult invalid(String err) {
        SsoVerifyResult r = new SsoVerifyResult();
        r.valid = false;
        r.errorMessage = err;
        return r;
    }
}
