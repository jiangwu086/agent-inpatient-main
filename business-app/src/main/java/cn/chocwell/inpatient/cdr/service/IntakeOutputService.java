package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.dto.IntakeOutputDto;
import cn.chocwell.inpatient.cdr.entity.IntakeOutput;
import cn.chocwell.inpatient.cdr.mapper.IntakeOutputMapper;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class IntakeOutputService {

    private final IntakeOutputMapper mapper;

    public IntakeOutputService(IntakeOutputMapper mapper) {
        this.mapper = mapper;
    }

    public List<IntakeOutputDto> listByPatient(Long patientId, LocalDate from, LocalDate to) {
        return mapper.selectByPatientWindow(patientId, from, to).stream()
                .map(this::toDto).collect(Collectors.toList());
    }

    private IntakeOutputDto toDto(IntakeOutput io) {
        IntakeOutputDto d = new IntakeOutputDto();
        d.setDate(io.getDate());
        d.setIntake(io.getIntakeTotalMl());
        d.setOutput(io.getOutputTotalMl());
        d.setUrine(io.getOutputUrineMl());
        d.setCrrt(io.getCrrtVolumeMl());
        d.setBalance(io.getBalanceMl());
        d.setIntakeOral(io.getIntakeOralMl());
        d.setIntakeIv(io.getIntakeIvMl());
        d.setOutputDrain(io.getOutputDrainMl());
        return d;
    }
}
