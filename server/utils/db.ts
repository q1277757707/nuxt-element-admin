import { createPool } from 'mysql2'
import mysql from 'mysql2/promise'
import { Kysely, MysqlDialect, sql, type Expression, type SqlBool } from 'kysely'
import type { Database } from './database'
import { likePattern } from './http'

type MysqlConfig = {
  host: string
  port: number
  user: string
  password: string
  database: string
}

const globalForDb = globalThis as unknown as {
  mysqlPool?: { end: () => Promise<void> }
  kysely?: Kysely<Database>
}

export function mysqlConfig(): MysqlConfig {
  const config = useRuntimeConfig()
  const database = String(config.mysql.database)

  if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw createError({
      statusCode: 500,
      statusMessage: '数据库名只能包含字母、数字和下划线',
    })
  }

  return {
    host: String(config.mysql.host),
    port: Number(config.mysql.port),
    user: String(config.mysql.user),
    password: String(config.mysql.password ?? ''),
    database,
  }
}

export function useKysely() {
  if (!globalForDb.kysely) {
    const previous = globalForDb.mysqlPool
    globalForDb.mysqlPool = undefined
    if (previous) void previous.end()

    const config = mysqlConfig()
    const pool = createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      waitForConnections: true,
      connectionLimit: 10,
      charset: 'utf8mb4',
      timezone: '+08:00',
    })
    globalForDb.kysely = new Kysely<Database>({
      dialect: new MysqlDialect({ pool }),
    })
  }

  return globalForDb.kysely
}

export async function resetDb() {
  if (globalForDb.kysely) {
    await globalForDb.kysely.destroy()
    globalForDb.kysely = undefined
  }
  if (globalForDb.mysqlPool) {
    await globalForDb.mysqlPool.end()
    globalForDb.mysqlPool = undefined
  }
}

export function insertId(result: { insertId?: bigint | number | null }) {
  return Number(result.insertId || 0)
}

export function like(column: string, value: string): Expression<SqlBool> {
  return sql<SqlBool>`${sql.ref(column)} LIKE ${likePattern(value)} ESCAPE '\\\\'`
}

export function formatTime(column: string) {
  return sql<string>`DATE_FORMAT(${sql.ref(column)}, '%Y-%m-%d %H:%i:%s')`
}

export async function setupDatabase(schemaSql: string) {
  const config = mysqlConfig()
  const connection = await mysql.createConnection({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    multipleStatements: true,
    charset: 'utf8mb4',
  })

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${config.database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    )
    await connection.query(`USE \`${config.database}\``)
    await connection.query('SET NAMES utf8mb4')
    await connection.query(schemaSql)
  }
  finally {
    await connection.end()
  }

  await resetDb()
}
