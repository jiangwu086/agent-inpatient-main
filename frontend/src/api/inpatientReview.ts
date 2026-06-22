// 住院诊查报告 API —— 对接 business-app InpatientReviewController
// 列表返回裸数组（非分页），用 callList 兼容；详情的 *_json 已由后端解析成对象。
import { call, callList } from './client';
import type { PageResult } from './types';

export interface DrugFinding { drug?: string; issue?: string; severity?: string; verdict?: string; evidence?: string; source?: string }
export interface Interaction { drugA?: string; drugB?: string; mechanism?: string; severity?: string; needs_kb_check?: boolean; source?: string }
export interface Duplicate { drugs?: string[]; reason?: string }
export interface Reconciliation { action?: string; drug?: string; reason?: string }
export interface Effectiveness { drug?: string; indication?: string; verdict?: string; evidence?: string; confidence?: string }
export interface AdverseSignal { drug?: string; suspected_reaction?: string; abnormal_finding?: string; likelihood?: string; source?: string }
export interface SolventNote { drug?: string; note?: string; source?: string }
export interface DoctorAdvice { action?: string; drug?: string; reason?: string; source?: string }
export interface PatientAdvice { drug?: string; note?: string }

export interface ReviewStep {
  step_key: string; step_name?: string; step_index?: number;
  status?: string; duration_ms?: number; error_message?: string;
}

export interface InpatientReviewListItem {
  id: string;
  patient_id: string;
  patient_name?: string;
  bed_no?: string;
  dept_name?: string;
  attending?: string;
  encounter_id?: string;
  status: string;            // running / pending_review / approved / dismissed / failed
  current_step?: number;
  execution_id?: string;
  reviewer_name?: string;
  reviewed_at?: string;
  created_at?: string;
  updated_at?: string;
  finding_count?: number;
  interaction_count?: number;
  adverse_count?: number;
  advice_count?: number;
}

export interface ReviewCandidate {
  id: string;
  name?: string;
  gender?: string;
  birthDate?: string;
  bedNo?: string;
  deptName?: string;
  attending?: string;
  admittedAt?: string;
  dischargedAt?: string;
  admitDiagnosis?: string;
  diagnosesText?: string;
  lastReviewStatus?: string;
  lastReviewId?: string;
  lastReviewAt?: string;
}

export interface CandidateFilter {
  dept?: string;
  doctor?: string;
  admittedFrom?: string;
  admittedTo?: string;
  dischargedFrom?: string;
  dischargedTo?: string;
  diagnosis?: string;
  drug?: string;
  procedure?: string;
  q?: string;
  page?: number;
  size?: number;
}

export interface InpatientReviewDetail extends InpatientReviewListItem {
  patient_gender?: string;
  patient_age?: number;
  admitted_at?: string;
  discharged_at?: string;
  error_message?: string;
  doctor_task_status?: string;   // 医生待办状态：handled = 医生已采纳/确认知晓
  timeline_json?: { diagnoses?: any[]; drug_periods?: any[]; lab_series?: any[]; progress_notes?: any[] };
  drug_findings_json?: { findings?: DrugFinding[] };
  interactions_json?: { interactions?: Interaction[]; duplicates?: Duplicate[]; reconciliation?: Reconciliation[]; solvent_notes?: SolventNote[] };
  effectiveness_json?: { assessments?: Effectiveness[] };
  adverse_signals_json?: { signals?: AdverseSignal[] };
  advice_doctor_json?: DoctorAdvice[];
  advice_patient_json?: PatientAdvice[];
  reviewer_note?: string;
  steps?: ReviewStep[];
}

export const inpatientReviewApi = {
  list(params?: { patientId?: string; status?: string }): Promise<InpatientReviewListItem[]> {
    return callList<InpatientReviewListItem>(
      '/api/v1/inpatient-review/reports',
      { method: 'GET', params },
    );
  },
  detail(id: string): Promise<InpatientReviewDetail> {
    return call<InpatientReviewDetail>(
      `/api/v1/inpatient-review/reports/${id}`,
      { method: 'GET' },
    );
  },
  review(id: string, body: { decision: 'approved' | 'dismissed'; note?: string }): Promise<{ id: string; status: string; doctorNotified?: boolean }> {
    return call<{ id: string; status: string; doctorNotified?: boolean }>(
      `/api/v1/inpatient-review/reports/${id}/review`,
      { method: 'POST', data: body },
    );
  },
  /** 发起诊查·候选患者多维筛选（科室/医生/出入院日期/疾病/药品/项目组合，分页）。 */
  candidates(params?: CandidateFilter): Promise<PageResult<ReviewCandidate>> {
    return call<PageResult<ReviewCandidate>>(
      '/api/v1/inpatient-review/candidates',
      { method: 'GET', params },
    );
  },
  /** 重跑失败的诊查（复用原报告行，立即返回 running）。 */
  retry(id: string): Promise<{ reportId?: string; status?: string }> {
    return call<{ reportId?: string; status?: string }>(
      `/api/v1/inpatient-review/reports/${id}/retry`,
      { method: 'POST' },
    );
  },
  /** 对患者异步发起六步诊查：立即返回 running 报告 id，后台执行。 */
  start(patientId: string): Promise<{ reportId?: string; status?: string }> {
    return call<{ reportId?: string; status?: string }>(
      '/api/v1/inpatient-review/start',
      { method: 'POST', data: { patientId } },
    );
  },
};
