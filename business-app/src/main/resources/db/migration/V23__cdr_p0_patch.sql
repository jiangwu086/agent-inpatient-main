-- ============================================================================
-- V23 · CDR P0 补丁：医嘱修改史 / 转科转床 / 审方UNIQUE / 数据访问审计 / 患者合并
-- ============================================================================

-- 1. 医嘱修改历史
CREATE TABLE IF NOT EXISTS cdr_medication_request_history (
    id                      BIGSERIAL    PRIMARY KEY,
    medication_request_id   BIGINT       NOT NULL,
    patient_id              BIGINT       NOT NULL,
    encounter_id            BIGINT,
    snapshot_json           JSONB        NOT NULL,
    change_type             VARCHAR(16)  NOT NULL,
    change_reason           TEXT,
    changed_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    changed_by              BIGINT,
    changed_by_name         VARCHAR(64),
    source_system           VARCHAR(64),
    source_id               VARCHAR(128),
    synced_at               TIMESTAMPTZ,
    org_id                  BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_cmrh_change_type CHECK (
        change_type IN ('start','modify','hold','resume','stop')
    )
);
CREATE INDEX IF NOT EXISTS idx_cmrh_mreq_time
    ON cdr_medication_request_history(medication_request_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_cmrh_patient_time
    ON cdr_medication_request_history(patient_id, changed_at DESC);

COMMENT ON TABLE cdr_medication_request_history IS 'CDR · 医嘱修改历史（start/modify/hold/resume/stop 全留痕）';

-- 2. encounter 内转科 / 转床历史
CREATE TABLE IF NOT EXISTS cdr_encounter_transfer (
    id                BIGSERIAL    PRIMARY KEY,
    encounter_id      BIGINT       NOT NULL,
    patient_id        BIGINT       NOT NULL,
    from_dept_id      BIGINT,
    from_dept_name    VARCHAR(64),
    to_dept_id        BIGINT,
    to_dept_name      VARCHAR(64),
    from_bed_no       VARCHAR(32),
    to_bed_no         VARCHAR(32),
    transfer_type     VARCHAR(16)  DEFAULT 'inter_dept',
    transferred_at    TIMESTAMPTZ  NOT NULL,
    reason            TEXT,
    transferred_by    BIGINT,
    source_system     VARCHAR(64),
    source_id         VARCHAR(128),
    synced_at         TIMESTAMPTZ,
    org_id            BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_cet_transfer_type CHECK (
        transfer_type IN ('inter_dept','intra_dept','bed_only','icu_in','icu_out','operation','external_consult')
    )
);
CREATE INDEX IF NOT EXISTS idx_cet_encounter_time
    ON cdr_encounter_transfer(encounter_id, transferred_at);
CREATE INDEX IF NOT EXISTS idx_cet_patient_time
    ON cdr_encounter_transfer(patient_id, transferred_at);

COMMENT ON TABLE cdr_encounter_transfer IS 'CDR · 就诊期间转科/转床/进出ICU 历史';

-- 3. prescription_review 加 medication_request_id UNIQUE 约束
ALTER TABLE prescription_review
    ADD COLUMN IF NOT EXISTS medication_request_id BIGINT;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pr_med_req
    ON prescription_review(medication_request_id) WHERE deleted_at IS NULL;

-- 4. 数据访问审计表（GET 等只读操作审计，按月分区）
CREATE TABLE IF NOT EXISTS audit_data_access (
    id                  BIGSERIAL    NOT NULL,
    user_id             BIGINT       NOT NULL,
    username            VARCHAR(64),
    action              VARCHAR(16)  NOT NULL DEFAULT 'read',
    resource_type       VARCHAR(64)  NOT NULL,
    resource_id         VARCHAR(64),
    patient_id          BIGINT,
    sensitivity_level   VARCHAR(16)  DEFAULT 'normal',
    ip                  VARCHAR(45),
    user_agent          TEXT,
    request_uri         TEXT,
    trace_id            VARCHAR(64),
    accessed_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id              BIGINT       NOT NULL DEFAULT 1,
    PRIMARY KEY (id, accessed_at),
    CONSTRAINT ck_ada_sensitivity CHECK (
        sensitivity_level IN ('normal','sensitive','high_risk')
    )
) PARTITION BY RANGE (accessed_at);

CREATE TABLE IF NOT EXISTS audit_data_access_2026_05 PARTITION OF audit_data_access
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE IF NOT EXISTS audit_data_access_2026_06 PARTITION OF audit_data_access
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

CREATE INDEX IF NOT EXISTS idx_ada_user_time
    ON audit_data_access(user_id, accessed_at DESC);
CREATE INDEX IF NOT EXISTS idx_ada_patient_time
    ON audit_data_access(patient_id, accessed_at DESC) WHERE patient_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ada_resource
    ON audit_data_access(resource_type, resource_id);

COMMENT ON TABLE audit_data_access IS 'CDR · 数据访问审计（read 操作，按月 RANGE 分区）';

-- 5. 患者合并机制
CREATE TABLE IF NOT EXISTS cdr_patient_merge (
    id                    BIGSERIAL    PRIMARY KEY,
    survivor_patient_id   BIGINT       NOT NULL,
    merged_patient_id     BIGINT       NOT NULL,
    merged_mrn            VARCHAR(64),
    reason                TEXT,
    merged_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    merged_by             BIGINT,
    source_system         VARCHAR(64),
    source_id             VARCHAR(128),
    org_id                BIGINT       NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cpm_survivor ON cdr_patient_merge(survivor_patient_id);
CREATE INDEX IF NOT EXISTS idx_cpm_merged   ON cdr_patient_merge(merged_patient_id);

COMMENT ON TABLE cdr_patient_merge IS 'CDR · 患者合并记录（HIS 同 ID 合并后透传到 survivor）';

-- cdr_patient 加跳转字段
ALTER TABLE cdr_patient ADD COLUMN IF NOT EXISTS merged_into_id BIGINT;
CREATE INDEX IF NOT EXISTS idx_cdr_patient_merged_into
    ON cdr_patient(merged_into_id) WHERE merged_into_id IS NOT NULL;
