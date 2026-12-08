function readSql(value: unknown) {
  if (typeof value === 'string') return value
  if (value instanceof Uint8Array) return new TextDecoder().decode(value)
  return ''
}

export async function setupSchema() {
  const schemaSql = readSql(await useStorage('assets:sql').getItem('schema.sql'))
  if (!schemaSql.trim()) apiFail(500, '找不到 server/sql/schema.sql')
  await setupDatabase(schemaSql)
  return { ok: true }
}
