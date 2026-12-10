SET @add_plan = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE sys_schedule ADD COLUMN plan VARCHAR(500) NOT NULL DEFAULT '''' AFTER interval_minutes',
    'SELECT 1'
  )
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'sys_schedule'
    AND column_name = 'plan'
);
PREPARE add_schedule_plan FROM @add_plan;
EXECUTE add_schedule_plan;
DEALLOCATE PREPARE add_schedule_plan;

UPDATE sys_schedule
SET plan = CONCAT('{"mode":"hour","every":', interval_minutes DIV 60, ',"minute":0}')
WHERE plan = '' AND interval_minutes >= 60 AND interval_minutes MOD 60 = 0 AND interval_minutes DIV 60 IN (1, 2, 3, 4, 6, 8, 12);

UPDATE sys_schedule
SET plan = CONCAT('{"mode":"minute","every":', interval_minutes, '}')
WHERE plan = '' AND interval_minutes IN (1, 2, 3, 5, 10, 15, 20, 30);
