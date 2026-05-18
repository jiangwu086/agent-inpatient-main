-- ============================================================================
-- V5 · Cohort 域：患者群组
-- ============================================================================

CREATE TABLE cohort (
    id                 BIGINT       PRIMARY KEY,
    tenant_id          BIGINT       NOT NULL DEFAULT 1,
    name               VARCHAR(128) NOT NULL,
    description        TEXT,
    type               VARCHAR(16)  NOT NULL DEFAULT 'dynamic',
    filter_json        JSONB        NOT NULL,
    refresh_cron       VARCHAR(64),
    last_refreshed_at  TIMESTAMPTZ,
    member_count       INTEGER      NOT NULL DEFAULT 0,
    owner_id           BIGINT       NOT NULL,
    visibility         VARCHAR(16)  NOT NULL DEFAULT 'private',
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by         BIGINT,
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by         BIGINT,
    deleted_at         TIMESTAMPTZ,
    version            INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT ck_cohort_type CHECK (type IN ('dynamic','static')),
    CONSTRAINT ck_cohort_visibility CHECK (visibility IN ('private','department','public'))
);
CREATE INDEX idx_cohort_owner ON cohort(owner_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_cohort_visibility ON cohort(visibility) WHERE deleted_at IS NULL;

CREATE TABLE cohort_member (
    id           BIGINT       PRIMARY KEY,
    cohort_id    BIGINT       NOT NULL,
    patient_id   BIGINT       NOT NULL,
    snapshot_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    removed_at   TIMESTAMPTZ
);
CREATE UNIQUE INDEX uk_cohort_member ON cohort_member(cohort_id, patient_id) WHERE removed_at IS NULL;
CREATE INDEX idx_cohort_member_patient ON cohort_member(patient_id) WHERE removed_at IS NULL;

CREATE TABLE cohort_subscription (
    id                BIGINT      PRIMARY KEY,
    cohort_id         BIGINT      NOT NULL,
    user_id           BIGINT      NOT NULL,
    notify_on_change  BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uk_cohort_subscription ON cohort_subscription(cohort_id, user_id);
CREATE INDEX idx_cohort_subscription_user ON cohort_subscription(user_id);

COMMENT ON TABLE cohort IS '患者群组';
COMMENT ON TABLE cohort_member IS '群组成员快照';
COMMENT ON TABLE cohort_subscription IS '群组订阅';
