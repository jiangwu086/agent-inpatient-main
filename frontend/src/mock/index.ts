export * from './current-user';
export * from './patients';
export * from './prescriptions';
export * from './cohorts';
export * from './agents';
// 旧 connectors.ts 提供 dataQualitySummary；新数据接入 mock 覆盖更详细的 connectors / dictionaryEntries
export { dataQualitySummary } from './connectors';
export * from './admin-data-access';
export * from './admin-his-integration';
export * from './audit';
export * from './dashboard';
export * from './workbench';
export * from './patient-executions';
export * from './agent-groups';
export * from './prompts';
export { skills as skillsLibrary } from './skills';
export * from './knowledge';
export * from './admin-system';
export * from './messages';
export * from './profile';
export * from './admin-audit';
export * from './cockpit';
export {
  users as adminUsers,
  roles as adminRoles,
  permissions as adminPermissions,
  departments as adminDepartments,
} from './admin-org';
