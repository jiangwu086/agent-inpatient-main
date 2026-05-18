-- ============================================================================
-- V3 · Connector 域：数据源 / Mapping / 字典 / 原始事件
-- ============================================================================

CREATE TABLE connector_source (
    id            BIGINT       PRIMARY KEY,
    tenant_id     BIGINT       NOT NULL DEFAULT 1,
    code          VARCHAR(64)  NOT NULL,
    name          VARCHAR(128) NOT NULL,
    source_type   VARCHAR(32)  NOT NULL,
    config_json   JSONB        NOT NULL DEFAULT '{}'::jsonb,
    status        VARCHAR(16)  NOT NULL DEFAULT 'paused',
    last_sync_at  TIMESTAMPTZ,
    last_error    TEXT,
    description   TEXT,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by    BIGINT,
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by    BIGINT,
    deleted_at    TIMESTAMPTZ,
    version       INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT ck_connector_source_type CHECK (
        source_type IN ('db_pull','hl7_mllp','fhir_subscription','webhook','file_watch')
    ),
    CONSTRAINT ck_connector_source_status CHECK (
        status IN ('active','paused','error')
    )
);
CREATE UNIQUE INDEX uk_connector_source_code ON connector_source(code) WHERE deleted_at IS NULL;
CREATE INDEX idx_connector_source_status ON connector_source(status);

CREATE TABLE connector_mapping (
    id                  BIGINT       PRIMARY KEY,
    source_id           BIGINT       NOT NULL,
    target_resource     VARCHAR(32)  NOT NULL,
    version             INTEGER      NOT NULL DEFAULT 1,
    mapping_yaml        TEXT         NOT NULL,
    mapping_json        JSONB        NOT NULL DEFAULT '{}'::jsonb,
    status              VARCHAR(16)  NOT NULL DEFAULT 'draft',
    field_coverage_pct  DECIMAL(5,2),
    last_tested_at      TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by          BIGINT,
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by          BIGINT,
    deleted_at          TIMESTAMPTZ,
    CONSTRAINT ck_mapping_target CHECK (
        target_resource IN ('patient','encounter','condition','medication_request',
                            'medication_administration','observation','allergy_intolerance','diagnostic_report')
    ),
    CONSTRAINT ck_mapping_status CHECK (
        status IN ('draft','active','archived')
    )
);
CREATE INDEX idx_connector_mapping_source ON connector_mapping(source_id);
CREATE INDEX idx_connector_mapping_status ON connector_mapping(status, target_resource)
    WHERE deleted_at IS NULL;

CREATE TABLE connector_dictionary (
    id          BIGINT       PRIMARY KEY,
    code        VARCHAR(64)  NOT NULL,
    name        VARCHAR(128) NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by  BIGINT,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by  BIGINT,
    deleted_at  TIMESTAMPTZ
);
CREATE UNIQUE INDEX uk_connector_dictionary_code ON connector_dictionary(code) WHERE deleted_at IS NULL;

CREATE TABLE connector_dictionary_entry (
    id              BIGINT       PRIMARY KEY,
    dict_id         BIGINT       NOT NULL,
    source_code     VARCHAR(128) NOT NULL,
    source_label    VARCHAR(256),
    standard_code   VARCHAR(128),
    standard_label  VARCHAR(256),
    confidence      DECIMAL(3,2),
    match_status    VARCHAR(16)  NOT NULL DEFAULT 'unmatched',
    last_used_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_dict_entry_match CHECK (
        match_status IN ('auto','human_confirmed','rejected','unmatched')
    )
);
CREATE UNIQUE INDEX uk_dict_entry_source ON connector_dictionary_entry(dict_id, source_code);
CREATE INDEX idx_dict_entry_standard ON connector_dictionary_entry(dict_id, standard_code);
CREATE INDEX idx_dict_entry_status ON connector_dictionary_entry(dict_id, match_status);

-- ============================================================================
-- raw_event 按月分区
-- ============================================================================
CREATE TABLE raw_event (
    id              BIGINT       NOT NULL,
    source_id       BIGINT       NOT NULL,
    event_type      VARCHAR(64)  NOT NULL,
    raw_payload     JSONB        NOT NULL,
    raw_hash        VARCHAR(64)  NOT NULL,
    received_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    processed_at    TIMESTAMPTZ,
    process_status  VARCHAR(16)  NOT NULL DEFAULT 'pending',
    process_error   TEXT,
    retry_count     INTEGER      NOT NULL DEFAULT 0,
    PRIMARY KEY (id, received_at)
) PARTITION BY RANGE (received_at);

CREATE INDEX idx_raw_event_source_received ON raw_event(source_id, received_at DESC);
CREATE INDEX idx_raw_event_status ON raw_event(process_status, received_at)
    WHERE process_status = 'pending';
CREATE INDEX idx_raw_event_hash ON raw_event(raw_hash);

CREATE TABLE raw_event_2026_05 PARTITION OF raw_event
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE raw_event_2026_06 PARTITION OF raw_event
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

COMMENT ON TABLE connector_source IS '数据源 (HIS/LIS/PACS/药库 接入)';
COMMENT ON TABLE connector_mapping IS '字段映射配置 (核心 IP)';
COMMENT ON TABLE connector_dictionary IS '字典对齐表 (药品/ICD/科室/LOINC)';
COMMENT ON TABLE raw_event IS '原始事件留存 (分区表)';
