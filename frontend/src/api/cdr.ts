import { call } from './client';
import type { PageResult } from './types';
import type {
  Patient,
  PatientMedication,
  LabPanel,
  MicrobiologyResult,
  Imaging,
  ProgressNote,
  Surgery,
  PatientDiagnosis,
} from '@/types';

import { patients as mockPatients } from '@/mock';

/**
 * CDR（临床数据中心）API
 *
 * 真接口：business-app /api/v1/cdr/*
 * Mock 兜底：使用 @/mock/patients
 *
 * 患者档案 14 个子资源：基本信息 / 就诊 / 体征观察 / 化验 / 微生物 / 影像 /
 * 病程 / 出入量 / 手术 / 用药 / 过敏 / 诊断 / + encounter / + reports
 */

export interface CdrPageParams {
  page?: number;
  size?: number;
  q?: string;
}

function pickMockPatient(id: number): Patient {
  return mockPatients.find((p) => p.id === id) ?? mockPatients[0];
}

// 后端字段可能为 null（DB 真实数据不完整）；统一补默认值，避免页面 .substring/.charAt 等炸
function normalizePatient(raw: any): Patient {
  if (!raw) return raw;
  return {
    ...raw,
    name:               raw.name ?? '—',
    mrn:                raw.mrn ?? '—',
    gender:             raw.gender ?? 'unknown',
    age:                raw.age ?? 0,
    bedNo:              raw.bedNo ?? '—',
    deptName:           raw.deptName ?? '—',
    admittedAt:         raw.admittedAt ?? '',
    lengthOfStayDays:   raw.lengthOfStayDays ?? 0,
    primaryDiagnosis:   raw.primaryDiagnosis ?? '—',
    riskLevel:          raw.riskLevel ?? 'normal',
    aiAlerts:           raw.aiAlerts ?? 0,
    tags:               raw.tags ?? [],
    allergies:          raw.allergies ?? [],
    pastHistory:        raw.pastHistory ?? [],
    pastConditions:     raw.pastConditions ?? [],
    medications:        raw.medications ?? [],
    currentMedications: raw.currentMedications ?? [],
  } as Patient;
}

function normalizePatientPage(p: PageResult<any>): PageResult<Patient> {
  return { ...p, items: (p.items ?? []).map(normalizePatient) };
}

// ─── Patient ──────────────────────────────────────────────────
export const patientApi = {
  async list(params?: CdrPageParams & { riskLevel?: string; deptName?: string }): Promise<PageResult<Patient>> {
    const res = await call<PageResult<Patient>>(
      '/api/v1/cdr/patients',
      { method: 'GET', params },
      () => ({
        items: mockPatients,
        total: mockPatients.length,
        page: params?.page ?? 1,
        size: params?.size ?? mockPatients.length,
        totalPages: 1,
      }),
    );
    return normalizePatientPage(res);
  },
  async detail(id: number): Promise<Patient> {
    try {
      const raw = await call<Patient>(
        `/api/v1/cdr/patients/${id}`,
        { method: 'GET' },
        () => pickMockPatient(id),
      );
      return normalizePatient(raw);
    } catch (err: any) {
      // 后端无该患者 → 静默 fallback 到 mock（避免 Dashboard 因 mock 写死 id 拿 404 崩）
      if (err?.code === 10004 || err?.response?.status === 404) {
        return pickMockPatient(id);
      }
      throw err;
    }
  },

  // ─── 14 子资源（懒加载）─────────────────────────────────────
  encounters(id: number): Promise<unknown[]> {
    return call<unknown[]>(
      `/api/v1/cdr/patients/${id}/encounters`,
      { method: 'GET' },
      () => [],
    );
  },
  observations(id: number): Promise<unknown[]> {
    const p = pickMockPatient(id);
    return call<unknown[]>(
      `/api/v1/cdr/patients/${id}/vitals`,
      { method: 'GET' },
      () => p.observations ?? [],
    );
  },
  labs(id: number): Promise<LabPanel[]> {
    const p = pickMockPatient(id);
    return call<LabPanel[]>(
      `/api/v1/cdr/patients/${id}/labs`,
      { method: 'GET' },
      () => p.labResults ?? [],
    );
  },
  microbiology(id: number): Promise<MicrobiologyResult[]> {
    const p = pickMockPatient(id);
    return call<MicrobiologyResult[]>(
      `/api/v1/cdr/patients/${id}/microbiology`,
      { method: 'GET' },
      () => p.microbiology ?? [],
    );
  },
  imaging(id: number): Promise<Imaging[]> {
    const p = pickMockPatient(id);
    return call<Imaging[]>(
      `/api/v1/cdr/patients/${id}/imaging`,
      { method: 'GET' },
      () => p.imagings ?? [],
    );
  },
  progressNotes(id: number): Promise<ProgressNote[]> {
    const p = pickMockPatient(id);
    return call<ProgressNote[]>(
      `/api/v1/cdr/patients/${id}/progress-notes`,
      { method: 'GET' },
      () => p.progressNotes ?? [],
    );
  },
  intakeOutput(id: number): Promise<Patient['intakeOutput']> {
    const p = pickMockPatient(id);
    return call<Patient['intakeOutput']>(
      `/api/v1/cdr/patients/${id}/intake-output`,
      { method: 'GET' },
      () => p.intakeOutput ?? [],
    );
  },
  surgeries(id: number): Promise<Surgery[]> {
    const p = pickMockPatient(id);
    return call<Surgery[]>(
      `/api/v1/cdr/patients/${id}/surgeries`,
      { method: 'GET' },
      () => p.surgeries ?? [],
    );
  },
  medications(id: number): Promise<PatientMedication[]> {
    const p = pickMockPatient(id);
    return call<PatientMedication[]>(
      `/api/v1/cdr/patients/${id}/medications`,
      { method: 'GET' },
      () => p.medications ?? [],
    );
  },
  allergies(id: number): Promise<Patient['allergyDetails']> {
    const p = pickMockPatient(id);
    return call<Patient['allergyDetails']>(
      `/api/v1/cdr/patients/${id}/allergies`,
      { method: 'GET' },
      () => p.allergyDetails ?? [],
    );
  },
  diagnoses(id: number): Promise<PatientDiagnosis[]> {
    const p = pickMockPatient(id);
    return call<PatientDiagnosis[]>(
      `/api/v1/cdr/patients/${id}/diagnoses`,
      { method: 'GET' },
      () => p.currentDiagnoses ?? [],
    );
  },
};
