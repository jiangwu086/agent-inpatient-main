import { api } from './client';

export interface Recommendation {
  id: number;
  patientId: number;
  encounterId?: number;
  kind: string;
  candidatePayload: string;   // JSON 字符串
  aiModelVersion: string;
  generatedAt: string;
  status: string;
  review?: {
    id: number;
    reviewerName: string;
    action: string;
    rationale: string;
    signedAt: string;
  };
}

export interface EvidenceEntry {
  id: number;
  recommendationId: number;
  step: string;
  actorType: string;
  actorId: number | null;
  at: string;
  dataHash: string;
  prevHash: string | null;
  thisHash: string;
  payloadJson: string;
}

export interface ServiceFeeRecord {
  id: number;
  recommendationId: number;
  adoptionId: number;
  pharmacistUserId: number;
  feeType: string;
  feeAmount: number;
  billingPeriod: string;
  generatedAt: string;
  evidenceChainHeadHash: string;
  evidenceChainLength: number;
  status: string;
}

export const pharmApi = {
  list(status?: string): Promise<Recommendation[]> {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return api.get<Recommendation[]>('/api/v1/pharm/recommendations' + q);
  },
  detail(id: number): Promise<{
    recommendation: Recommendation;
    reviews: any[];
    adoption: any;
    chain: EvidenceEntry[];
    chainOk: boolean;
    chainErr: string | null;
  }> {
    return api.get(`/api/v1/pharm/recommendations/${id}`);
  },
  review(id: number, payload: { action: 'confirm' | 'modify' | 'reject'; rationale: string; modifiedPayload?: any }) {
    return api.post<{ reviewId: number; evidenceChainHead: string }>(
      `/api/v1/pharm/recommendations/${id}/review`, payload);
  },
  fees(opts: { period?: string; pharmacistUserId?: number } = {}): Promise<ServiceFeeRecord[]> {
    const q = new URLSearchParams();
    if (opts.period) q.set('period', opts.period);
    if (opts.pharmacistUserId) q.set('pharmacistUserId', String(opts.pharmacistUserId));
    return api.get<ServiceFeeRecord[]>('/api/v1/pharm/service-fee' + (q.toString() ? '?' + q : ''));
  },
  feeSummary(pharmacistUserId?: number): Promise<{ period: string; count: number; totalAmount: number }[]> {
    const q = pharmacistUserId ? `?pharmacistUserId=${pharmacistUserId}` : '';
    return api.get('/api/v1/pharm/service-fee/summary' + q);
  },
};
