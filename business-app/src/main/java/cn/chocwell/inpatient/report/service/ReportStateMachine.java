package cn.chocwell.inpatient.report.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;

import java.util.Map;
import java.util.Set;

/**
 * Report 状态机：严格定义合法转移。
 * <p>状态：draft / submitted / reviewing / approved / rejected / published / archived
 * <p>典型流：draft → submitted → approved/rejected → published → archived
 *           rejected → draft（修订）
 *           submitted → reviewing → approved/rejected
 */
public final class ReportStateMachine {

    public static final String DRAFT      = "draft";
    public static final String SUBMITTED  = "submitted";
    public static final String REVIEWING  = "reviewing";
    public static final String APPROVED   = "approved";
    public static final String REJECTED   = "rejected";
    public static final String PUBLISHED  = "published";
    public static final String ARCHIVED   = "archived";

    /** action → 允许的源状态集合 + 目标状态 */
    private static final Map<String, Transition> TRANSITIONS = Map.of(
            "submit",  new Transition(Set.of(DRAFT, REJECTED), SUBMITTED),
            "review",  new Transition(Set.of(SUBMITTED), REVIEWING),
            "approve", new Transition(Set.of(SUBMITTED, REVIEWING), APPROVED),
            "reject",  new Transition(Set.of(SUBMITTED, REVIEWING), REJECTED),
            "publish", new Transition(Set.of(APPROVED), PUBLISHED),
            "archive", new Transition(Set.of(PUBLISHED, REJECTED, APPROVED), ARCHIVED),
            "revise",  new Transition(Set.of(REJECTED), DRAFT)
    );

    private ReportStateMachine() {}

    public static String validateTransition(String currentStatus, String action) {
        Transition t = TRANSITIONS.get(action);
        if (t == null) {
            throw new BusinessException(ErrorCode.VALIDATION, "unknown action: " + action);
        }
        if (!t.from.contains(currentStatus)) {
            throw new BusinessException(ErrorCode.VALIDATION,
                    "状态 " + currentStatus + " 不允许执行 " + action);
        }
        return t.to;
    }

    public record Transition(Set<String> from, String to) {}
}
