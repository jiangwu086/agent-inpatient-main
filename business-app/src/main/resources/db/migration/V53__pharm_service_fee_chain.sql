-- ────────────────────────────────────────────────────────────────────
-- V53 · 药师服务费 + 证据链
--
-- 6 张表：
--   1) ai_recommendation        AI 推荐（candidate）
--   2) pharmacist_review        药师审核动作
--   3) doctor_adoption          医生采纳（HIS 回调）
--   4) evidence_chain_entry     证据链 append-only，含 sha256 hash 链
--   5) service_fee_record       服务费固化记录（T+24h 兑现校验后写入）
--   6) (隐含) HIS 端 prescription / order 的 source_recommendation_id 通过外部 connector 回写
-- ────────────────────────────────────────────────────────────────────

-- ─── 1. ai_recommendation ──────────────────────────────────────────
CREATE TABLE ai_recommendation (
  id                       BIGINT PRIMARY KEY,
  org_id                   BIGINT       NOT NULL DEFAULT 1,
  patient_id               BIGINT       NOT NULL,
  encounter_id             BIGINT,                                   -- = HIS admission_id
  kind                     VARCHAR(32)  NOT NULL,                    -- 审方 / 调整剂量 / 配伍冲突 / 抗菌选择
  candidate_payload        JSONB        NOT NULL,                    -- AI 原始输出
  ai_prompt_hash           VARCHAR(64),                              -- prompt 内容 sha256
  ai_model_version         VARCHAR(64),                              -- "qwen2.5-72b-2025-05-12"
  ai_input_snapshot_hash   VARCHAR(64),                              -- 输入数据 sha256（事后可重放）
  generated_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_by_agent_id      BIGINT,                                   -- 哪个智能体生成的
  status                   VARCHAR(16)  NOT NULL DEFAULT 'candidate'
    CHECK (status IN ('candidate','confirmed','rejected','superseded','adopted','declined','expired')),
  expires_at               TIMESTAMPTZ                               -- 默认 +72h
);
CREATE INDEX idx_airec_patient   ON ai_recommendation(patient_id);
CREATE INDEX idx_airec_enc       ON ai_recommendation(encounter_id);
CREATE INDEX idx_airec_status    ON ai_recommendation(status);
CREATE INDEX idx_airec_generated ON ai_recommendation(generated_at DESC);
COMMENT ON TABLE ai_recommendation IS 'AI 推荐（candidate 一直到 adopted 全生命周期）';

-- ─── 2. pharmacist_review ──────────────────────────────────────────
CREATE TABLE pharmacist_review (
  id                  BIGINT PRIMARY KEY,
  recommendation_id   BIGINT       NOT NULL REFERENCES ai_recommendation(id) ON DELETE CASCADE,
  reviewer_user_id    BIGINT       NOT NULL,                         -- = iam_user.id
  reviewer_dept_id    BIGINT,
  reviewer_title      VARCHAR(32),
  action              VARCHAR(16)  NOT NULL                          -- confirm / modify / reject
    CHECK (action IN ('confirm','modify','reject')),
  modified_payload    JSONB,                                         -- 修改后的内容
  rationale           TEXT         NOT NULL,                         -- 审核理由（必填）
  signed_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
  signature_hash      VARCHAR(64),                                   -- HMAC(reviewer + payload + ts, vault_key)
  ip_hash             VARCHAR(64),
  user_agent_hash     VARCHAR(64)
);
CREATE INDEX idx_pharmreview_rec  ON pharmacist_review(recommendation_id);
CREATE INDEX idx_pharmreview_user ON pharmacist_review(reviewer_user_id);
CREATE INDEX idx_pharmreview_time ON pharmacist_review(signed_at DESC);
COMMENT ON TABLE pharmacist_review IS '药师审核动作（confirm / modify / reject）';

-- ─── 3. doctor_adoption ────────────────────────────────────────────
CREATE TABLE doctor_adoption (
  id                       BIGINT PRIMARY KEY,
  recommendation_id        BIGINT       NOT NULL REFERENCES ai_recommendation(id) ON DELETE CASCADE,
  pharmacist_review_id     BIGINT       NOT NULL REFERENCES pharmacist_review(id),
  doctor_user_id           BIGINT       NOT NULL,
  doctor_dept_id           BIGINT,
  adopted_at               TIMESTAMPTZ  NOT NULL,
  his_order_id             BIGINT,                                   -- HIS 那侧生成的医嘱 id
  his_prescription_id      BIGINT,                                   -- 或处方 id
  his_callback_payload     JSONB,                                    -- HIS 原始回调内容
  callback_hmac            VARCHAR(64),                              -- HIS 共享 secret 签名
  ip_hash                  VARCHAR(64),
  created_at               TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_adoption_rec     ON doctor_adoption(recommendation_id);
CREATE INDEX idx_adoption_doc     ON doctor_adoption(doctor_user_id);
CREATE INDEX idx_adoption_hisord  ON doctor_adoption(his_order_id);
CREATE INDEX idx_adoption_time    ON doctor_adoption(adopted_at DESC);
COMMENT ON TABLE doctor_adoption IS '医生采纳（HIS 回调入库）';

-- ─── 4. evidence_chain_entry（append-only Merkle-ish 链）─────────────
CREATE TABLE evidence_chain_entry (
  id                  BIGINT PRIMARY KEY,
  recommendation_id   BIGINT       NOT NULL,                         -- 不外键，因为 rec 可能被软删，但链要永存
  step                VARCHAR(32)  NOT NULL                          -- ai_generated / pharm_confirmed / hooked / doctor_adopted / order_active / billed / voided
    CHECK (step IN ('ai_generated','pharm_confirmed','pharm_rejected','hooked','doctor_adopted','doctor_declined','order_active','order_modified','order_cancelled','billed','voided','disputed')),
  actor_type          VARCHAR(16)  NOT NULL                          -- system / agent / pharmacist / doctor / cron
    CHECK (actor_type IN ('system','agent','pharmacist','doctor','cron','external_his')),
  actor_id            BIGINT,                                        -- iam_user.id 或 agent_id
  at                  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  ip_hash             VARCHAR(64),
  ua_hash             VARCHAR(64),
  data_hash           VARCHAR(64)  NOT NULL,                         -- 本步产物 sha256
  prev_hash           VARCHAR(64),                                   -- 上一步 this_hash；同一 rec 内首条为 NULL
  this_hash           VARCHAR(64)  NOT NULL UNIQUE,                  -- sha256(prev_hash + data_hash + step + at)
  payload_json        JSONB                                          -- 本步快照
);
CREATE INDEX idx_evidence_rec    ON evidence_chain_entry(recommendation_id, at);
CREATE INDEX idx_evidence_step   ON evidence_chain_entry(step);
CREATE INDEX idx_evidence_actor  ON evidence_chain_entry(actor_type, actor_id);
COMMENT ON TABLE evidence_chain_entry IS '证据链 append-only 哈希链 — 任意一行被改/删，链断，下游服务费自动撤销';

-- ─── 5. service_fee_record ─────────────────────────────────────────
CREATE TABLE service_fee_record (
  id                          BIGINT PRIMARY KEY,
  org_id                      BIGINT       NOT NULL DEFAULT 1,
  recommendation_id           BIGINT       NOT NULL REFERENCES ai_recommendation(id),
  adoption_id                 BIGINT       NOT NULL REFERENCES doctor_adoption(id),
  pharmacist_user_id          BIGINT       NOT NULL,
  pharmacist_dept_id          BIGINT,
  fee_type                    VARCHAR(32)  NOT NULL                  -- 审方 / MTM / TDM / 抗菌评估
    CHECK (fee_type IN ('rx_review','mtm','tdm','antibiotic_eval','therapy_adjust','other')),
  fee_amount                  NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  billing_period              CHAR(6)      NOT NULL,                 -- YYYYMM
  generated_at                TIMESTAMPTZ  NOT NULL DEFAULT now(),
  evidence_chain_head_hash    VARCHAR(64)  NOT NULL,                 -- 指向链最末 entry.this_hash
  evidence_chain_length       INT          NOT NULL,                 -- 链长（entries 数）
  status                      VARCHAR(16)  NOT NULL DEFAULT 'pending_bill'
    CHECK (status IN ('pending_bill','billed','disputed','voided')),
  voided_at                   TIMESTAMPTZ,
  voided_reason               TEXT
);
CREATE INDEX idx_fee_pharm    ON service_fee_record(pharmacist_user_id);
CREATE INDEX idx_fee_period   ON service_fee_record(billing_period);
CREATE INDEX idx_fee_status   ON service_fee_record(status);
CREATE INDEX idx_fee_rec      ON service_fee_record(recommendation_id);
COMMENT ON TABLE service_fee_record IS '药师服务费固化记录（T+24h cron 兑现校验后写入）';
