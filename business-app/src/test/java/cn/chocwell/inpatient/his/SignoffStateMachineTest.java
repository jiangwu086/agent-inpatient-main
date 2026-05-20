package cn.chocwell.inpatient.his;

import cn.chocwell.inpatient.his.service.SignoffStateMachine;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class SignoffStateMachineTest {

    @Test
    void aiFlaggedCanGoToPharmacistDecided() {
        assertTrue(SignoffStateMachine.canTransition(
                SignoffStateMachine.AI_FLAGGED, SignoffStateMachine.PHARM_DECIDED));
    }

    @Test
    void pharmacistDecidedCanGoToPhysicianReplied() {
        assertTrue(SignoffStateMachine.canTransition(
                SignoffStateMachine.PHARM_DECIDED, SignoffStateMachine.PHYS_REPLIED));
    }

    @Test
    void physicianRepliedCanGoToSignoffComplete() {
        assertTrue(SignoffStateMachine.canTransition(
                SignoffStateMachine.PHYS_REPLIED, SignoffStateMachine.SIGNOFF_COMPLETE));
    }

    @Test
    void signoffCompleteCanGoToBillingCharged() {
        assertTrue(SignoffStateMachine.canTransition(
                SignoffStateMachine.SIGNOFF_COMPLETE, SignoffStateMachine.BILLING_CHARGED));
    }

    @Test
    void billingChargedCanGoToWritebackDone() {
        assertTrue(SignoffStateMachine.canTransition(
                SignoffStateMachine.BILLING_CHARGED, SignoffStateMachine.WRITEBACK_DONE));
    }

    @Test
    void anyStateCanGoToClosedNoCharge() {
        assertTrue(SignoffStateMachine.canTransition(
                SignoffStateMachine.AI_FLAGGED, SignoffStateMachine.CLOSED_NO_CHARGE));
        assertTrue(SignoffStateMachine.canTransition(
                SignoffStateMachine.PHARM_DECIDED, SignoffStateMachine.CLOSED_NO_CHARGE));
        assertTrue(SignoffStateMachine.canTransition(
                SignoffStateMachine.PHYS_REPLIED, SignoffStateMachine.CLOSED_NO_CHARGE));
    }

    @Test
    void terminalCannotTransition() {
        assertFalse(SignoffStateMachine.canTransition(
                SignoffStateMachine.WRITEBACK_DONE, SignoffStateMachine.BILLING_CHARGED));
        assertFalse(SignoffStateMachine.canTransition(
                SignoffStateMachine.CLOSED_NO_CHARGE, SignoffStateMachine.AI_FLAGGED));
        assertTrue(SignoffStateMachine.isTerminal(SignoffStateMachine.WRITEBACK_DONE));
        assertTrue(SignoffStateMachine.isTerminal(SignoffStateMachine.CLOSED_NO_CHARGE));
    }

    @Test
    void illegalSkippingThrows() {
        assertThrows(IllegalStateException.class,
                () -> SignoffStateMachine.requireTransition(
                        SignoffStateMachine.AI_FLAGGED, SignoffStateMachine.SIGNOFF_COMPLETE));
        assertThrows(IllegalStateException.class,
                () -> SignoffStateMachine.requireTransition(
                        SignoffStateMachine.AI_FLAGGED, SignoffStateMachine.BILLING_CHARGED));
    }

    @Test
    void sameStateNotAllowed() {
        assertFalse(SignoffStateMachine.canTransition(
                SignoffStateMachine.AI_FLAGGED, SignoffStateMachine.AI_FLAGGED));
    }

    @Test
    void nullStatesNotAllowed() {
        assertFalse(SignoffStateMachine.canTransition(null, SignoffStateMachine.AI_FLAGGED));
        assertFalse(SignoffStateMachine.canTransition(SignoffStateMachine.AI_FLAGGED, null));
    }
}
