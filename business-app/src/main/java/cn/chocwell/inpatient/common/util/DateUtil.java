package cn.chocwell.inpatient.common.util;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

public final class DateUtil {
    public static final ZoneOffset UTC = ZoneOffset.UTC;
    public static final DateTimeFormatter ISO = DateTimeFormatter.ISO_OFFSET_DATE_TIME;

    private DateUtil() {}

    public static OffsetDateTime nowUtc() {
        return OffsetDateTime.now(UTC);
    }

    public static String formatIso(OffsetDateTime t) {
        return t == null ? null : t.withOffsetSameInstant(UTC).format(ISO);
    }

    public static OffsetDateTime parseIso(String s) {
        return s == null ? null : OffsetDateTime.parse(s, ISO);
    }
}
