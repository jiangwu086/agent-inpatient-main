package cn.chocwell.inpatient.his.service;

import java.util.Map;
import java.util.Set;

/**
 * Signoff 7 状态机：
 *
 *   ai_flagged
 *     ├─→ pharmacist_decided
 *     │     ├─→ physician_replied
 *     │     │     ├─→ signoff_complete
 *     │     │     │     ├─→ billing_charged
 *     │     │     │     │     └─→ writeback_done
 *     │     │     │     └─→ closed_no_charge
 *     │     │     └─→ closed_no_charge   (disagree 或超时)
 *     │     └─→ closed_no_charge          (reject 或超时)
 *     └─→ closed_no_charge                (超时)
 */
public final class SignoffStateMachine {

    public static final String AI_FLAGGED        = "ai_flagged";
    public static final String PHARM_DECIDED     = "pharmacist_decided";
    public static final String PHYS_REPLIED      = "physician_replied";
    public static final String SIGNOFF_COMPLETE  = "signoff_complete";
    public static final String BILLING_CHARGED   = "billing_charged";
    public static final String WRITEBACK_DONE    = "writeback_done";
    public static final String CLOSED_NO_CHARGE  = "closed_no_charge";

    private static final Map<String, Set<String>> ALLOWED = Map.of(
            AI_FLAGGED,       Set.of(PHARM_DECIDED, CLOSED_NO_CHARGE),
            PHARM_DECIDED,    Set.of(PHYS_REPLIED, CLOSED_NO_CHARGE),
            PHYS_REPLIED,     Set.of(SIGNOFF_COMPLETE, CLOSED_NO_CHARGE),
            SIGNOFF_COMPLETE, Set.of(BILLING_CHARGED, CLOSED_NO_CHARGE),
            BILLING_CHARGED,  Set.of(WRITEBACK_DONE, CLOSED_NO_CHARGE),
            WRITEBACK_DONE,   Set.of(),
            CLOSED_NO_CHARGE, Set.of()
    );

    private SignoffStateMachine() {}

    public static boolean canTransition(String from, String to) {
        if (from == null || to == null) return false;
        if (from.equals(to)) return false;
        Set<String> next = ALLOWED.get(from);
        return next != null && next.contains(to);
    }

    public static void requireTransition(String from, String to) {
        if (!canTransition(from, to)) {
            throw new IllegalStateException("非法状态切换：" + from + " → " + to);
        }
    }

    public static boolean isTerminal(String state) {
        return WRITEBACK_DONE.equals(state) || CLOSED_NO_CHARGE.equals(state);
    }
}
