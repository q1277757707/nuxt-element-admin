import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const envText = await readFile(join(root, '.env'), 'utf8').catch(() => '')

function envValue(name, fallback = '') {
  const line = envText.split(/\r?\n/).find(item => item.startsWith(`${name}=`))
  return line ? line.slice(name.length + 1).trim() : fallback
}

const connection = await mysql.createConnection({
  host: envValue('NUXT_MYSQL_HOST', '127.0.0.1'),
  port: Number(envValue('NUXT_MYSQL_PORT', '3306')),
  user: envValue('NUXT_MYSQL_USER', 'root'),
  password: envValue('NUXT_MYSQL_PASSWORD', 'root123'),
  database: envValue('NUXT_MYSQL_DATABASE', 'nuxt_app'),
  multipleStatements: true,
  charset: 'utf8mb4',
})

await connection.query(`
  CREATE TABLE IF NOT EXISTS sys_migration (
    name VARCHAR(150) NOT NULL,
    applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`)

const dir = join(root, 'server/sql/migrations')
const files = (await readdir(dir)).filter(name => name.endsWith('.sql')).sort()
for (const file of files) {
  const key = `migrations/${file}`
  const [rows] = await connection.query('SELECT name FROM sys_migration WHERE name = ?', [key])
  if (rows.length) {
    console.log('skip', key)
    continue
  }
  const sqlText = await readFile(join(dir, file), 'utf8')
  await connection.query(sqlText)
  await connection.query('INSERT INTO sys_migration (name) VALUES (?)', [key])
  console.log('applied', key)
}
await connection.end()
console.log('migrate done')
