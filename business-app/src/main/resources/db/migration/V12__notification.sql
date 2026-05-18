-- ============================================================================
-- V12 · Notification 域：通知
-- ============================================================================

CREATE TABLE notification (
    id            BIGINT       PRIMARY KEY,
    tenant_id     BIGINT       NOT NULL DEFAULT 1,
    recipient_id  BIGINT       NOT NULL,
    type          VARCHAR(16)  NOT NULL DEFAULT 'business',
    channel       VARCHAR(16)  NOT NULL DEFAULT 'in_app',
    title         VARCHAR(256) NOT NULL,
    body          TEXT,
    link_url      VARCHAR(512),
    payload_json  JSONB,
    status        VARCHAR(16)  NOT NULL DEFAULT 'pending',
    sent_at       TIMESTAMPTZ,
    read_at       TIMESTAMPTZ,
    error_message TEXT,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_notif_type CHECK (type IN ('system','business','alert')),
    CONSTRAINT ck_notif_channel CHECK (channel IN ('in_app','sms','email','wechat')),
    CONSTRAINT ck_notif_status CHECK (status IN ('pending','sent','failed','read'))
);
CREATE INDEX idx_notif_recipient ON notification(recipient_id, status, created_at DESC);
CREATE INDEX idx_notif_pending ON notification(status) WHERE status = 'pending';

COMMENT ON TABLE notification IS '多通道通知';
