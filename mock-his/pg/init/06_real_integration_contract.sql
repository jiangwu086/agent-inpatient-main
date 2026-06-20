SET timezone = 'Asia/Shanghai';
SET search_path TO mock_his, public;

CREATE TABLE IF NOT EXISTS dept_dict (
  id              bigint PRIMARY KEY,
  dept_code       varchar(32) NOT NULL UNIQUE,
  dept_name       varchar(64) NOT NULL,
  parent_code     varchar(32),
  dept_type       varchar(32) NOT NULL,
  status          varchar(16) NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active','disabled')),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff_dict (
  id              bigint PRIMARY KEY,
  staff_code      varchar(32) NOT NULL UNIQUE,
  staff_name      varchar(64) NOT NULL,
  dept_code       varchar(32) REFERENCES dept_dict(dept_code),
  staff_type      varchar(32) NOT NULL,
  title           varchar(32),
  license_no      varchar(64),
  status          varchar(16) NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active','disabled')),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bed_dict (
  id              bigint PRIMARY KEY,
  bed_no          varchar(32) NOT NULL UNIQUE,
  ward            varchar(64) NOT NULL,
  dept_code       varchar(32) REFERENCES dept_dict(dept_code),
  status          varchar(16) NOT NULL DEFAULT 'occupied'
                  CHECK (status IN ('available','occupied','disabled')),
  patient_id      bigint REFERENCES patient(id),
  admission_id    bigint REFERENCES admission(id),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS his_event_outbox (
  id              bigint PRIMARY KEY,
  event_no        varchar(64) NOT NULL UNIQUE,
  event_type      varchar(64) NOT NULL,
  aggregate_type  varchar(64) NOT NULL,
  aggregate_id    bigint NOT NULL,
  patient_id      bigint REFERENCES patient(id),
  admission_id    bigint REFERENCES admission(id),
  occurred_at     timestamptz NOT NULL,
  payload_json    jsonb NOT NULL DEFAULT '{}'::jsonb,
  status          varchar(16) NOT NULL DEFAULT 'ready'
                  CHECK (status IN ('ready','pulled','dead')),
  pulled_at       timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_his_event_outbox_status_time
  ON his_event_outbox(status, occurred_at);
CREATE INDEX IF NOT EXISTS idx_his_event_outbox_patient
  ON his_event_outbox(patient_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS pharmacy_advice_writeback (
  id              bigint PRIMARY KEY,
  request_no      varchar(64) NOT NULL UNIQUE,
  review_id       bigint,
  recommendation_id bigint,
  adoption_id     bigint,
  patient_id      bigint REFERENCES patient(id),
  admission_id    bigint REFERENCES admission(id),
  advice_type     varchar(32) NOT NULL,
  payload_json    jsonb NOT NULL,
  status          varchar(16) NOT NULL DEFAULT 'received'
                  CHECK (status IN ('received','accepted','rejected','cancelled')),
  ack_code        varchar(32),
  ack_message     text,
  received_at     timestamptz NOT NULL DEFAULT now(),
  processed_at    timestamptz
);
CREATE INDEX IF NOT EXISTS idx_pharmacy_advice_wb_review
  ON pharmacy_advice_writeback(review_id);

CREATE TABLE IF NOT EXISTS pharmacy_service_writeback (
  id              bigint PRIMARY KEY,
  request_no      varchar(64) NOT NULL UNIQUE,
  service_record_no varchar(64),
  review_id       bigint,
  patient_id      bigint REFERENCES patient(id),
  admission_id    bigint REFERENCES admission(id),
  pharmacist_name varchar(64),
  payload_json    jsonb NOT NULL,
  status          varchar(16) NOT NULL DEFAULT 'received'
                  CHECK (status IN ('received','accepted','rejected','cancelled')),
  ack_code        varchar(32),
  ack_message     text,
  received_at     timestamptz NOT NULL DEFAULT now(),
  processed_at    timestamptz
);

CREATE TABLE IF NOT EXISTS billing_writeback (
  id              bigint PRIMARY KEY,
  request_no      varchar(64) NOT NULL UNIQUE,
  review_id       bigint,
  patient_id      bigint REFERENCES patient(id),
  admission_id    bigint REFERENCES admission(id),
  fee_code        varchar(64),
  fee_name        varchar(128) NOT NULL,
  amount          numeric(14,2),
  payload_json    jsonb NOT NULL,
  status          varchar(16) NOT NULL DEFAULT 'received'
                  CHECK (status IN ('received','accepted','rejected','cancelled')),
  ack_code        varchar(32),
  ack_message     text,
  received_at     timestamptz NOT NULL DEFAULT now(),
  processed_at    timestamptz
);

CREATE TABLE IF NOT EXISTS adr_writeback (
  id              bigint PRIMARY KEY,
  request_no      varchar(64) NOT NULL UNIQUE,
  patient_id      bigint REFERENCES patient(id),
  admission_id    bigint REFERENCES admission(id),
  drug_name       varchar(128) NOT NULL,
  severity        varchar(32),
  payload_json    jsonb NOT NULL,
  status          varchar(16) NOT NULL DEFAULT 'received'
                  CHECK (status IN ('received','accepted','rejected','cancelled')),
  ack_code        varchar(32),
  ack_message     text,
  received_at     timestamptz NOT NULL DEFAULT now(),
  processed_at    timestamptz
);

INSERT INTO dept_dict (id, dept_code, dept_name, dept_type)
VALUES
  (9001, 'ONC',  '肿瘤内科', 'clinical'),
  (9002, 'CARD', '心内科',   'clinical'),
  (9003, 'ICU',  '重症医学科', 'clinical'),
  (9004, 'NEPH', '肾内科',   'clinical'),
  (9005, 'RESP', '呼吸与危重症医学科', 'clinical'),
  (9010, 'PHARM','药学部',   'pharmacy')
ON CONFLICT (dept_code) DO UPDATE
SET dept_name = EXCLUDED.dept_name,
    dept_type = EXCLUDED.dept_type,
    updated_at = now();

INSERT INTO staff_dict (id, staff_code, staff_name, dept_code, staff_type, title, license_no)
VALUES
  (9101, 'D-A', '测医师A', 'ONC',  'doctor',     '主治医师', 'SYN-DOC-A'),
  (9102, 'D-B', '测医师B', 'CARD', 'doctor',     '主治医师', 'SYN-DOC-B'),
  (9103, 'D-C', '测医师C', 'ICU',  'doctor',     '副主任医师', 'SYN-DOC-C'),
  (9104, 'D-D', '测医师D', 'NEPH', 'doctor',     '主任医师', 'SYN-DOC-D'),
  (9105, 'D-E', '测医师E', 'RESP', 'doctor',     '主治医师', 'SYN-DOC-E'),
  (9110, 'P-A', '测药师A', 'PHARM','pharmacist', '主管药师', 'SYN-PHA-A')
ON CONFLICT (staff_code) DO UPDATE
SET staff_name = EXCLUDED.staff_name,
    dept_code = EXCLUDED.dept_code,
    staff_type = EXCLUDED.staff_type,
    title = EXCLUDED.title,
    license_no = EXCLUDED.license_no,
    updated_at = now();

INSERT INTO bed_dict (id, bed_no, ward, dept_code, patient_id, admission_id)
SELECT 9200 + row_number() OVER (ORDER BY b.bed_no),
       b.bed_no,
       b.ward,
       CASE
         WHEN b.dept_name LIKE '%肿瘤%' THEN 'ONC'
         WHEN b.dept_name LIKE '%心%' THEN 'CARD'
         WHEN b.dept_name LIKE '%ICU%' OR b.dept_name LIKE '%重症%' THEN 'ICU'
         WHEN b.dept_name LIKE '%肾%' THEN 'NEPH'
         WHEN b.dept_name LIKE '%呼吸%' THEN 'RESP'
         ELSE 'ONC'
       END,
       b.patient_id,
       b.id
  FROM (
    SELECT DISTINCT ON (a.bed_no) a.*
      FROM admission a
     ORDER BY a.bed_no, a.discharge_date IS NULL DESC, a.admit_date DESC, a.id DESC
  ) b
ON CONFLICT (bed_no) DO UPDATE
SET ward = EXCLUDED.ward,
    dept_code = EXCLUDED.dept_code,
    patient_id = EXCLUDED.patient_id,
    admission_id = EXCLUDED.admission_id,
    status = 'occupied',
    updated_at = now();

INSERT INTO his_event_outbox (
  id, event_no, event_type, aggregate_type, aggregate_id,
  patient_id, admission_id, occurred_at, payload_json
)
SELECT 930000000000 + row_number() OVER (ORDER BY x.occurred_at, x.aggregate_type, x.aggregate_id),
       x.event_no, x.event_type, x.aggregate_type, x.aggregate_id,
       x.patient_id, x.admission_id, x.occurred_at, x.payload_json
  FROM (
    SELECT 'evt-order-' || id AS event_no,
           'order.signed' AS event_type,
           'order_long' AS aggregate_type,
           id AS aggregate_id,
           patient_id,
           admission_id,
           signed_at AS occurred_at,
           jsonb_build_object('orderId', id, 'itemName', item_name, 'status', status) AS payload_json
      FROM order_long
    UNION ALL
    SELECT 'evt-lab-' || id,
           'lab.reported',
           'lab_report',
           id,
           patient_id,
           admission_id,
           reported_at,
           jsonb_build_object('reportId', id, 'reportNo', report_no, 'category', category, 'critical', is_critical)
      FROM lab_report
    UNION ALL
    SELECT 'evt-rx-' || id,
           'prescription.reviewed',
           'prescription',
           id,
           patient_id,
           admission_id,
           COALESCE(reviewed_at, prescribed_at),
           jsonb_build_object('rxId', id, 'rxNo', rx_no, 'reviewResult', review_result, 'status', status)
      FROM prescription
  ) x
ON CONFLICT (event_no) DO NOTHING;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA mock_his TO mock_anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA mock_his TO mock_writer;
