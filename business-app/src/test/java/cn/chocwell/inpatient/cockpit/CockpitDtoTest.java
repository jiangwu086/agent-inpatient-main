package cn.chocwell.inpatient.cockpit;

import cn.chocwell.inpatient.cockpit.dto.CockpitHospitalDataDto;
import cn.chocwell.inpatient.cockpit.dto.CockpitOperationsDataDto;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CockpitDtoTest {

    @Test
    void hospitalDtoCanPopulateAllSections() {
        CockpitHospitalDataDto h = new CockpitHospitalDataDto();

        CockpitHospitalDataDto.Ops ops = new CockpitHospitalDataDto.Ops();
        ops.setInHouse(1200);
        ops.setBedUseRate(0.92d);
        h.setOps(ops);

        CockpitHospitalDataDto.WardBedHeat heat = new CockpitHospitalDataDto.WardBedHeat();
        heat.setWard("ICU");
        heat.setTotal(20);
        heat.setUsed(19);
        heat.setRate(0.95d);
        heat.setTone("danger");
        h.setWardBedHeat(List.of(heat));

        CockpitHospitalDataDto.Finance fin = new CockpitHospitalDataDto.Finance();
        fin.setMonthDrugRevenueWan(523.4);
        fin.setDrugRatioPct(0.32);
        h.setFinance(fin);

        assertEquals(1200, h.getOps().getInHouse());
        assertEquals(0.92d, h.getOps().getBedUseRate());
        assertEquals(1, h.getWardBedHeat().size());
        assertEquals("danger", h.getWardBedHeat().get(0).getTone());
        assertEquals(523.4, h.getFinance().getMonthDrugRevenueWan());
    }

    @Test
    void operationsDtoExposesAlertsAndToken() {
        CockpitOperationsDataDto o = new CockpitOperationsDataDto();

        CockpitOperationsDataDto.Alerts al = new CockpitOperationsDataDto.Alerts();
        al.setP0(2);
        al.setP1(7);
        al.setP2(20);
        o.setAlerts(al);

        CockpitOperationsDataDto.Token tk = new CockpitOperationsDataDto.Token();
        tk.setMonthInput(1_000_000);
        tk.setMonthOutput(800_000);
        tk.setDailyAvg(60_000);
        tk.setTrend7d(List.of(50_000L, 60_000L, 70_000L));
        o.setToken(tk);

        assertEquals(2, o.getAlerts().getP0());
        assertEquals(1_000_000, o.getToken().getMonthInput());
        assertEquals(3, o.getToken().getTrend7d().size());
    }

    @Test
    void operationsAgentAcceptRowAcceptsZeroCalls() {
        CockpitOperationsDataDto.AgentAcceptRow row = new CockpitOperationsDataDto.AgentAcceptRow();
        row.setName("处方审核 Agent");
        row.setCalls(0);
        row.setAcceptRate(0);
        assertEquals(0, row.getCalls());
        assertEquals(0d, row.getAcceptRate());
    }
}
