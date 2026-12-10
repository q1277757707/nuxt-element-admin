SET @add_storage = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE sys_file ADD COLUMN storage VARCHAR(10) NOT NULL DEFAULT ''local'' AFTER stored_name',
    'SELECT 1'
  )
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'sys_file'
    AND column_name = 'storage'
);
PREPARE add_file_storage FROM @add_storage;
EXECUTE add_file_storage;
DEALLOCATE PREPARE add_file_storage;
