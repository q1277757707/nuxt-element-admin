SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS sys_file (
  file_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  file_name VARCHAR(200) NOT NULL,
  stored_name VARCHAR(80) NOT NULL,
  mime VARCHAR(100) NOT NULL DEFAULT '',
  size INT UNSIGNED NOT NULL DEFAULT 0,
  user_id INT UNSIGNED NOT NULL DEFAULT 0,
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (file_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_job (
  job_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  payload VARCHAR(2000) NOT NULL DEFAULT '{}',
  status TINYINT NOT NULL DEFAULT 0,
  attempts INT NOT NULL DEFAULT 0,
  error_msg VARCHAR(500) NOT NULL DEFAULT '',
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finish_time DATETIME NULL,
  PRIMARY KEY (job_id),
  KEY idx_job_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_schedule (
  schedule_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  handler VARCHAR(50) NOT NULL,
  interval_minutes INT NOT NULL DEFAULT 60,
  payload VARCHAR(2000) NOT NULL DEFAULT '{}',
  status TINYINT NOT NULL DEFAULT 0,
  last_run DATETIME NULL,
  remark VARCHAR(200) NOT NULL DEFAULT '',
  PRIMARY KEY (schedule_id),
  KEY idx_schedule_handler (handler)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_notice (
  notice_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(100) NOT NULL,
  content VARCHAR(2000) NOT NULL DEFAULT '',
  status TINYINT NOT NULL DEFAULT 0,
  create_by VARCHAR(30) NOT NULL DEFAULT '',
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notice_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_notice_user (
  notice_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  read_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notice_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO sys_schedule (schedule_id, name, handler, interval_minutes, payload, status, remark) VALUES
(1, '清理过期日志', 'log.purge', 60, '{"days":30}', 0, '删除 30 天前的操作日志和登录日志');

INSERT IGNORE INTO sys_menu (menu_id, parent_id, menu_name, path, menu_type, perms, order_num, visible, status) VALUES
(40, 0, '系统工具', '/tool', 'M', '', 4, 1, 0),
(41, 40, '代码生成', '/tool/gen', 'C', 'tool:gen:list', 1, 1, 0),
(42, 1, '文件管理', '/system/file', 'C', 'system:file:list', 8, 1, 0),
(43, 1, '通知公告', '/system/notice', 'C', 'system:notice:list', 9, 1, 0),
(44, 31, '在线用户', '/monitor/online', 'C', 'monitor:online:list', 3, 1, 0),
(45, 31, '定时任务', '/monitor/schedule', 'C', 'monitor:schedule:list', 4, 1, 0),
(46, 31, '任务队列', '/monitor/job', 'C', 'monitor:job:list', 5, 1, 0),
(47, 42, '文件删除', '', 'F', 'system:file:remove', 1, 1, 0),
(48, 43, '公告新增', '', 'F', 'system:notice:add', 1, 1, 0),
(49, 43, '公告修改', '', 'F', 'system:notice:edit', 2, 1, 0),
(50, 43, '公告删除', '', 'F', 'system:notice:remove', 3, 1, 0),
(51, 45, '任务执行', '', 'F', 'monitor:schedule:run', 1, 1, 0),
(52, 44, '强制下线', '', 'F', 'monitor:online:forceLogout', 1, 1, 0),
(53, 2, '用户导出', '', 'F', 'system:user:export', 5, 1, 0),
(54, 2, '用户导入', '', 'F', 'system:user:import', 6, 1, 0),
(55, 41, '生成代码', '', 'F', 'tool:gen:build', 1, 1, 0);

INSERT IGNORE INTO sys_role_menu (role_id, menu_id)
SELECT 1, menu_id FROM sys_menu WHERE menu_id BETWEEN 40 AND 55;
