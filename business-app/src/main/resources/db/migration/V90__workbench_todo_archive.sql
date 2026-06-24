CREATE TABLE IF NOT EXISTS wb_todo_task_archive (
    task_source VARCHAR(32) NOT NULL,
    task_id     BIGINT      NOT NULL,
    archived_by BIGINT,
    archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    org_id      BIGINT      NOT NULL DEFAULT 1,
    PRIMARY KEY (task_source, task_id)
);

CREATE INDEX IF NOT EXISTS idx_wb_todo_archive_at
    ON wb_todo_task_archive(archived_at DESC);

COMMENT ON TABLE wb_todo_task_archive IS '工作台 · 待办归档状态（覆盖多源聚合任务）';
