-- V34 消息中心（合同 §2.9）

CREATE TABLE msg_message (
  id              BIGSERIAL PRIMARY KEY,
  category        VARCHAR(16) NOT NULL
    CHECK (category IN ('task','alert','chat','system','approval')),
  priority        VARCHAR(16) DEFAULT 'normal'
    CHECK (priority IN ('low','normal','high','urgent')),
  recipient_id    BIGINT NOT NULL,
  sender_id       BIGINT,
  sender_name     VARCHAR(64),
  title           VARCHAR(256) NOT NULL,
  summary         VARCHAR(512),
  body            TEXT,

  status          VARCHAR(16) NOT NULL DEFAULT 'unread'
    CHECK (status IN ('unread','read','archived','deleted')),
  read_at         TIMESTAMPTZ,
  archived_at     TIMESTAMPTZ,

  created_at      TIMESTAMPTZ DEFAULT NOW(),
  org_id          BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX idx_mm_recipient_status ON msg_message(recipient_id, status, created_at DESC);
CREATE INDEX idx_mm_category ON msg_message(category, created_at DESC);

CREATE TABLE msg_message_resource (
  id              BIGSERIAL PRIMARY KEY,
  message_id      BIGINT NOT NULL,
  resource_type   VARCHAR(32) NOT NULL
    CHECK (resource_type IN ('patient','agent','order','cohort','report','skill','prompt','prescription_review','adr','task')),
  resource_id     VARCHAR(64) NOT NULL,
  label           VARCHAR(128),
  link            VARCHAR(256),
  org_id          BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX idx_mmr_message ON msg_message_resource(message_id);
