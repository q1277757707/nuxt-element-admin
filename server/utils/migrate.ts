import mysql from 'mysql2/promise'

function readSql(value: unknown) {
  if (typeof value === 'string') return value
  if (value instanceof Uint8Array) return new TextDecoder().decode(value)
  return ''
}

/** 按文件名顺序执行 server/sql/migrations，已执行的记在 sys_migration */
export async function runMigrations() {
  const config = mysqlConfig()
  const connection = await mysql.createConnection({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    multipleStatements: true,
    charset: 'utf8mb4',
  })
  const applied: string[] = []
  try {
    await connection.query('SET NAMES utf8mb4')
    await connection.query(`
      CREATE TABLE IF NOT EXISTS sys_migration (
        name VARCHAR(150) NOT NULL,
        applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `)
    const storage = useStorage('assets:sql')
    const keys = (await storage.getKeys())
      .filter(key => key.startsWith('migrations/') && key.endsWith('.sql'))
      .sort()
    for (const key of keys) {
      const [rows] = await connection.query<mysql.RowDataPacket[]>('SELECT name FROM sys_migration WHERE name = ?', [key])
      if (rows.length) continue
      const sqlText = readSql(await storage.getItem(key))
      if (!sqlText.trim()) continue
      await connection.query(sqlText)
      await connection.query('INSERT INTO sys_migration (name) VALUES (?)', [key])
      applied.push(key)
    }
  }
  finally {
    await connection.end()
  }
  if (applied.length) await resetDb()
  return applied
}
