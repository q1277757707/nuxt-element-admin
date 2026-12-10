SET @drop_index = (
  SELECT IF(COUNT(*) > 0, 'ALTER TABLE sys_schedule DROP INDEX uk_schedule_handler', 'SELECT 1')
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'sys_schedule'
    AND index_name = 'uk_schedule_handler'
);
PREPARE drop_schedule_handler FROM @drop_index;
EXECUTE drop_schedule_handler;
DEALLOCATE PREPARE drop_schedule_handler;

ALTER TABLE sys_schedule MODIFY payload VARCHAR(2000) NOT NULL DEFAULT '{}';
