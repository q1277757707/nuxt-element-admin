-- 导入时务必 UTF-8（Docker 初始化默认 latin1 会导致中文乱码）
SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

CREATE TABLE IF NOT EXISTS sys_dept (
  dept_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_id INT UNSIGNED NOT NULL DEFAULT 0,
  ancestors VARCHAR(500) NOT NULL DEFAULT '0',
  dept_name VARCHAR(100) NOT NULL,
  order_num INT NOT NULL DEFAULT 0,
  leader VARCHAR(50) NOT NULL DEFAULT '',
  phone VARCHAR(20) NOT NULL DEFAULT '',
  status TINYINT NOT NULL DEFAULT 0,
  del_flag TINYINT NOT NULL DEFAULT 0,
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (dept_id),
  KEY idx_dept_parent (parent_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_user (
  user_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  dept_id INT UNSIGNED NULL,
  username VARCHAR(30) NOT NULL,
  nickname VARCHAR(30) NOT NULL,
  password VARCHAR(128) NOT NULL,
  email VARCHAR(100) NOT NULL DEFAULT '',
  phone VARCHAR(20) NOT NULL DEFAULT '',
  sex TINYINT NOT NULL DEFAULT 0,
  status TINYINT NOT NULL DEFAULT 0,
  del_flag TINYINT NOT NULL DEFAULT 0,
  login_ip VARCHAR(64) NOT NULL DEFAULT '',
  login_time DATETIME NULL,
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  remark VARCHAR(500) NOT NULL DEFAULT '',
  PRIMARY KEY (user_id),
  UNIQUE KEY uk_username (username),
  KEY idx_user_dept (dept_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_post (
  post_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  post_code VARCHAR(64) NOT NULL,
  post_name VARCHAR(50) NOT NULL,
  post_sort INT NOT NULL DEFAULT 0,
  status TINYINT NOT NULL DEFAULT 0,
  remark VARCHAR(500) NOT NULL DEFAULT '',
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (post_id),
  UNIQUE KEY uk_post_code (post_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_menu (
  menu_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_id INT UNSIGNED NOT NULL DEFAULT 0,
  menu_name VARCHAR(50) NOT NULL,
  path VARCHAR(200) NOT NULL DEFAULT '',
  menu_type CHAR(1) NOT NULL,
  perms VARCHAR(100) NOT NULL DEFAULT '',
  icon VARCHAR(50) NOT NULL DEFAULT '',
  order_num INT NOT NULL DEFAULT 0,
  visible TINYINT NOT NULL DEFAULT 1,
  status TINYINT NOT NULL DEFAULT 0,
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (menu_id),
  KEY idx_menu_parent (parent_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_role (
  role_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_name VARCHAR(30) NOT NULL,
  role_key VARCHAR(100) NOT NULL,
  role_sort INT NOT NULL DEFAULT 0,
  data_scope TINYINT NOT NULL DEFAULT 1,
  status TINYINT NOT NULL DEFAULT 0,
  remark VARCHAR(500) NOT NULL DEFAULT '',
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (role_id),
  UNIQUE KEY uk_role_key (role_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_user_role (
  user_id INT UNSIGNED NOT NULL,
  role_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, role_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_user_post (
  user_id INT UNSIGNED NOT NULL,
  post_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, post_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_role_menu (
  role_id INT UNSIGNED NOT NULL,
  menu_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, menu_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_role_dept (
  role_id INT UNSIGNED NOT NULL,
  dept_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, dept_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_dict_type (
  dict_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  dict_name VARCHAR(100) NOT NULL,
  dict_type VARCHAR(100) NOT NULL,
  status TINYINT NOT NULL DEFAULT 0,
  remark VARCHAR(500) NOT NULL DEFAULT '',
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (dict_id),
  UNIQUE KEY uk_dict_type (dict_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_dict_data (
  dict_code INT UNSIGNED NOT NULL AUTO_INCREMENT,
  dict_type VARCHAR(100) NOT NULL,
  dict_label VARCHAR(100) NOT NULL,
  dict_value VARCHAR(100) NOT NULL,
  dict_sort INT NOT NULL DEFAULT 0,
  status TINYINT NOT NULL DEFAULT 0,
  remark VARCHAR(500) NOT NULL DEFAULT '',
  PRIMARY KEY (dict_code),
  KEY idx_dict_type (dict_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_config (
  config_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  config_name VARCHAR(100) NOT NULL,
  config_key VARCHAR(100) NOT NULL,
  config_value VARCHAR(500) NOT NULL,
  remark VARCHAR(500) NOT NULL DEFAULT '',
  create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (config_id),
  UNIQUE KEY uk_config_key (config_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_oper_log (
  oper_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(50) NOT NULL DEFAULT '',
  business_type TINYINT NOT NULL DEFAULT 0,
  method VARCHAR(10) NOT NULL DEFAULT '',
  oper_name VARCHAR(50) NOT NULL DEFAULT '',
  oper_url VARCHAR(255) NOT NULL DEFAULT '',
  oper_ip VARCHAR(64) NOT NULL DEFAULT '',
  oper_param TEXT,
  json_result TEXT,
  status TINYINT NOT NULL DEFAULT 0,
  error_msg VARCHAR(2000) NOT NULL DEFAULT '',
  cost_time INT NOT NULL DEFAULT 0,
  oper_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (oper_id),
  KEY idx_oper_time (oper_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_logininfor (
  info_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL DEFAULT '',
  ipaddr VARCHAR(64) NOT NULL DEFAULT '',
  status TINYINT NOT NULL DEFAULT 0,
  msg VARCHAR(255) NOT NULL DEFAULT '',
  login_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (info_id),
  KEY idx_login_time (login_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_session (
  token VARCHAR(64) NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  expire_time DATETIME NOT NULL,
  PRIMARY KEY (token),
  KEY idx_session_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sys_file (
  file_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  file_name VARCHAR(200) NOT NULL,
  stored_name VARCHAR(80) NOT NULL,
  storage VARCHAR(10) NOT NULL DEFAULT 'local',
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
  plan VARCHAR(500) NOT NULL DEFAULT '',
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

INSERT IGNORE INTO sys_dept (dept_id, parent_id, ancestors, dept_name, order_num, leader, phone, status) VALUES
(100, 0, '0', '总公司', 1, '管理员', '', 0),
(101, 100, '0,100', '研发部', 1, '部门经理', '', 0),
(102, 100, '0,100', '市场部', 2, '', '', 0),
(103, 101, '0,100,101', '研发一组', 1, '', '', 0);

INSERT IGNORE INTO sys_post (post_id, post_code, post_name, post_sort, status, remark) VALUES
(1, 'ceo', '董事长', 1, 0, ''),
(2, 'manager', '经理', 2, 0, ''),
(3, 'staff', '员工', 3, 0, '');

INSERT IGNORE INTO sys_role (role_id, role_name, role_key, role_sort, data_scope, status, remark) VALUES
(1, '超级管理员', 'admin', 1, 1, 0, '全部数据权限'),
(2, '部门经理', 'manager', 2, 4, 0, '本部门及以下数据权限');

INSERT IGNORE INTO sys_user (user_id, dept_id, username, nickname, password, sex, status, remark) VALUES
(1, 100, 'admin', '系统管理员', 'scrypt$c7fcb496b9f0275e2bf05e1cda6461a4$a5195d99d8c3f27259054eb4f401c7aed8ca0385ed295912d528ceeafd31cc7d', 1, 0, '初始密码 admin123'),
(2, 101, 'manager', '部门经理', 'scrypt$c7fcb496b9f0275e2bf05e1cda6461a4$a5195d99d8c3f27259054eb4f401c7aed8ca0385ed295912d528ceeafd31cc7d', 1, 0, '初始密码 admin123'),
(3, 103, 'staff', '研发员工', 'scrypt$c7fcb496b9f0275e2bf05e1cda6461a4$a5195d99d8c3f27259054eb4f401c7aed8ca0385ed295912d528ceeafd31cc7d', 0, 0, '初始密码 admin123');

INSERT IGNORE INTO sys_user_role (user_id, role_id) VALUES (1, 1), (2, 2);
INSERT IGNORE INTO sys_user_post (user_id, post_id) VALUES (1, 1), (2, 2), (3, 3);

INSERT IGNORE INTO sys_menu (menu_id, parent_id, menu_name, path, menu_type, perms, order_num, visible, status) VALUES
(1, 0, '系统管理', '/system', 'M', '', 1, 1, 0),
(2, 1, '用户管理', '/system/user', 'C', 'system:user:list', 1, 1, 0),
(3, 2, '用户新增', '', 'F', 'system:user:add', 1, 1, 0),
(4, 2, '用户修改', '', 'F', 'system:user:edit', 2, 1, 0),
(5, 2, '用户删除', '', 'F', 'system:user:remove', 3, 1, 0),
(6, 2, '重置密码', '', 'F', 'system:user:resetPwd', 4, 1, 0),
(7, 1, '部门管理', '/system/dept', 'C', 'system:dept:list', 2, 1, 0),
(8, 7, '部门新增', '', 'F', 'system:dept:add', 1, 1, 0),
(9, 7, '部门修改', '', 'F', 'system:dept:edit', 2, 1, 0),
(10, 7, '部门删除', '', 'F', 'system:dept:remove', 3, 1, 0),
(11, 1, '岗位管理', '/system/post', 'C', 'system:post:list', 3, 1, 0),
(12, 11, '岗位新增', '', 'F', 'system:post:add', 1, 1, 0),
(13, 11, '岗位修改', '', 'F', 'system:post:edit', 2, 1, 0),
(14, 11, '岗位删除', '', 'F', 'system:post:remove', 3, 1, 0),
(15, 1, '菜单管理', '/system/menu', 'C', 'system:menu:list', 4, 1, 0),
(16, 15, '菜单新增', '', 'F', 'system:menu:add', 1, 1, 0),
(17, 15, '菜单修改', '', 'F', 'system:menu:edit', 2, 1, 0),
(18, 15, '菜单删除', '', 'F', 'system:menu:remove', 3, 1, 0),
(19, 1, '角色管理', '/system/role', 'C', 'system:role:list', 5, 1, 0),
(20, 19, '角色新增', '', 'F', 'system:role:add', 1, 1, 0),
(21, 19, '角色修改', '', 'F', 'system:role:edit', 2, 1, 0),
(22, 19, '角色删除', '', 'F', 'system:role:remove', 3, 1, 0),
(23, 1, '字典管理', '/system/dict', 'C', 'system:dict:list', 6, 1, 0),
(24, 23, '字典新增', '', 'F', 'system:dict:add', 1, 1, 0),
(25, 23, '字典修改', '', 'F', 'system:dict:edit', 2, 1, 0),
(26, 23, '字典删除', '', 'F', 'system:dict:remove', 3, 1, 0),
(27, 1, '参数管理', '/system/config', 'C', 'system:config:list', 7, 1, 0),
(28, 27, '参数新增', '', 'F', 'system:config:add', 1, 1, 0),
(29, 27, '参数修改', '', 'F', 'system:config:edit', 2, 1, 0),
(30, 27, '参数删除', '', 'F', 'system:config:remove', 3, 1, 0),
(31, 0, '系统监控', '/monitor', 'M', '', 2, 1, 0),
(32, 31, '操作日志', '/monitor/oper-log', 'C', 'monitor:operlog:list', 1, 1, 0),
(33, 31, '登录日志', '/monitor/login-log', 'C', 'monitor:logininfor:list', 2, 1, 0),
(34, 0, '个人中心', '/account', 'M', '', 3, 1, 0),
(35, 34, '个人资料', '/profile', 'C', '', 1, 1, 0),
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

INSERT IGNORE INTO sys_schedule (schedule_id, name, handler, interval_minutes, payload, status, remark) VALUES
(1, '清理过期日志', 'log.purge', 60, '{"days":30}', 0, '删除 30 天前的操作日志和登录日志');

INSERT IGNORE INTO sys_role_menu (role_id, menu_id)
SELECT 1, menu_id FROM sys_menu;

INSERT IGNORE INTO sys_role_menu (role_id, menu_id) VALUES
(2, 1), (2, 2), (2, 7);

INSERT IGNORE INTO sys_dict_type (dict_id, dict_name, dict_type, status, remark) VALUES
(1, '用户性别', 'sys_user_sex', 0, ''),
(2, '系统状态', 'sys_normal_disable', 0, '');

INSERT IGNORE INTO sys_dict_data (dict_code, dict_type, dict_label, dict_value, dict_sort, status) VALUES
(1, 'sys_user_sex', '未知', '0', 1, 0),
(2, 'sys_user_sex', '男', '1', 2, 0),
(3, 'sys_user_sex', '女', '2', 3, 0),
(4, 'sys_normal_disable', '正常', '0', 1, 0),
(5, 'sys_normal_disable', '停用', '1', 2, 0);

INSERT IGNORE INTO sys_config (config_id, config_name, config_key, config_value, remark) VALUES
(1, '用户初始密码', 'sys.user.initPassword', 'admin123', '重置密码时的默认值'),
(2, '系统名称', 'sys.index.title', '系统管理', '后台显示名称');
