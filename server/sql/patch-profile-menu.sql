-- 个人中心：仅登录即可访问，不挂权限标识（新库走 schema.sql 可忽略本文件）
SET NAMES utf8mb4;

INSERT IGNORE INTO sys_menu (menu_id, parent_id, menu_name, path, menu_type, perms, order_num, visible, status) VALUES
(34, 0, '个人中心', '/account', 'M', '', 3, 1, 0),
(35, 34, '个人资料', '/profile', 'C', '', 1, 1, 0);

UPDATE sys_menu SET perms = '' WHERE menu_id IN (34, 35);

DELETE FROM sys_role_menu WHERE menu_id = 36;
DELETE FROM sys_menu WHERE menu_id = 36;