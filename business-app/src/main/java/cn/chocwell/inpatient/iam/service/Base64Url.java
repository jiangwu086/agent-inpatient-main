package cn.chocwell.inpatient.iam.service;

import java.util.Base64;

final class Base64Url {
    private Base64Url() {}

    static String encode(byte[] b) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }
}
