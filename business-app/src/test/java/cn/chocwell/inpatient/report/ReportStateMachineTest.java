package cn.chocwell.inpatient.report;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.report.service.ReportStateMachine;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ReportStateMachineTest {

    @Test
    void draftCanSubmit() {
        assertEquals("submitted", ReportStateMachine.validateTransition("draft", "submit"));
    }

    @Test
    void submittedCanApprove() {
        assertEquals("approved", ReportStateMachine.validateTransition("submitted", "approve"));
    }

    @Test
    void approvedCanPublish() {
        assertEquals("published", ReportStateMachine.validateTransition("approved", "publish"));
    }

    @Test
    void rejectedCanRevise() {
        assertEquals("draft", ReportStateMachine.validateTransition("rejected", "revise"));
    }

    @Test
    void illegalTransitionThrows() {
        assertThrows(BusinessException.class,
                () -> ReportStateMachine.validateTransition("draft", "publish"));
        assertThrows(BusinessException.class,
                () -> ReportStateMachine.validateTransition("published", "submit"));
    }

    @Test
    void unknownActionThrows() {
        assertThrows(BusinessException.class,
                () -> ReportStateMachine.validateTransition("draft", "foo"));
    }
}
