-- ============================================================
-- DSC5003 Online Recruitment Platform - base seed data
-- Safe to run repeatedly (dictionaries are idempotent; admin is
-- inserted only if the email does not already exist).
--
-- Default admin:
--   email:    admin@example.com
--   password: Admin@12345
-- Change this password immediately after first login.
-- ============================================================

BEGIN;

INSERT INTO industry (name) VALUES
    ('互联网'),
    ('金融'),
    ('教育'),
    ('医疗健康'),
    ('制造业'),
    ('零售'),
    ('物流'),
    ('房地产'),
    ('咨询'),
    ('文化传媒')
ON CONFLICT (name) DO NOTHING;

INSERT INTO city (name, code) VALUES
    ('香港', 'HKG'),
    ('深圳', 'SZX'),
    ('广州', 'CAN'),
    ('上海', 'SHA'),
    ('北京', 'PEK'),
    ('杭州', 'HGH'),
    ('成都', 'CTU'),
    ('武汉', 'WUH'),
    ('南京', 'NKG'),
    ('苏州', 'SZV')
ON CONFLICT (name) DO NOTHING;

INSERT INTO skill (name) VALUES
    ('Java'),
    ('Python'),
    ('SQL'),
    ('JavaScript'),
    ('TypeScript'),
    ('React'),
    ('Node.js'),
    ('Spring Boot'),
    ('Excel'),
    ('数据分析'),
    ('项目管理'),
    ('英语'),
    ('日语'),
    ('产品设计'),
    ('UI 设计')
ON CONFLICT (name) DO NOTHING;

INSERT INTO user_account (email, password_hash, role, status)
SELECT 'admin@example.com',
       crypt('Admin@12345', gen_salt('bf', 12)),
       'ADMIN',
       'ACTIVE'
WHERE NOT EXISTS (
    SELECT 1 FROM user_account WHERE lower(email) = lower('admin@example.com')
);

COMMIT;
