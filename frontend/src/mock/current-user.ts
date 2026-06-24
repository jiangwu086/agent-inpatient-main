import type { User } from '@/types';

export const currentUser: User = {
  id: 12,
  username: '13800138000',
  displayName: '张药师',
  primaryDeptName: '心血管内科',
  roles: ['pharmacist'],
  permissions: [
    'prescription:view',
    'prescription:review',
    'monitoring:view',
    'monitoring:handle',
    'patient:view',
    'cohort:view',
    'cohort:execute',
    'agent:view',
    'connector:manage',
    'mapping:manage',
    'dictionary:manage',
    'data_quality:view',
    'audit:view',
    'iam:user_manage',
  ],
};

export const currentHospital = {
  name: '南充市中心医院',
  code: 'NCSZX',
};
