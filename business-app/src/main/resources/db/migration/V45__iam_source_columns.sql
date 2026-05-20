-- ============================================================================
-- V45 · IAM 双源 CHECK 修订（加入 sso）
-- V16 已加 source 列；这里只补 CHECK 约束
-- ============================================================================

ALTER TABLE iam_user DROP CONSTRAINT IF EXISTS ck_iam_user_source;
ALTER TABLE iam_user ADD CONSTRAINT ck_iam_user_source CHECK (
  source IS NULL OR source IN ('his_sync','manual','ad_ldap','sso')
);

ALTER TABLE iam_dept DROP CONSTRAINT IF EXISTS ck_iam_dept_source;
ALTER TABLE iam_dept ADD CONSTRAINT ck_iam_dept_source CHECK (
  source IS NULL OR source IN ('his_sync','manual')
);
