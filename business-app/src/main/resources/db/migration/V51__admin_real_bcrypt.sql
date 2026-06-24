-- V51 · admin 密码切换为真 BCrypt hash（admin / admin）
-- 原 V13 seed 写入的是占位假 hash，配合 PasswordEncoder.verifyBcryptLegacy 兜底
-- 现已切换为真正的 BCryptPasswordEncoder，必须用真 hash 才能登录

-- bcrypt("admin", cost=10) — 已用 python bcrypt 生成
UPDATE iam_user
SET password_hash = '$2a$10$k2NSc2a2Hqoe2D62mgPi4OgoGRewtg7d2kTv4p.xXAaM0CMa9yHuO',
    must_change_password = true,
    password_changed_at = NULL
WHERE username = 'admin' AND password_hash LIKE '$2a$10$ZX7H7tWp%';
