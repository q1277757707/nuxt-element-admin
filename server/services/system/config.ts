import type { H3Event } from 'h3'

function formOf(body: Record<string, unknown>) {
  const configName = asText(body.configName)
  const configKey = asText(body.configKey)
  const configValue = asText(body.configValue)
  const remark = asText(body.remark)
  if (!configName || configName.length > 100) apiFail(400, '请填写参数名称')
  if (!/^[A-Za-z][\w.:-]{1,99}$/.test(configKey)) apiFail(400, '参数键名需以字母开头')
  if (!configValue || configValue.length > 500) apiFail(400, '请填写参数键值')
  if (remark.length > 500) apiFail(400, '备注过长')
  return { configName, configKey, configValue, remark }
}

export async function listConfigs(event: H3Event) {
  const { query, page, pageSize, offset } = pageParams(event)
  const configName = asText(query.configName)
  const configKey = asText(query.configKey)
  const filtered = useKysely()
    .selectFrom('sys_config')
    .$if(Boolean(configName), qb => qb.where(like('config_name', configName)))
    .$if(Boolean(configKey), qb => qb.where(like('config_key', configKey)))
  const totalRow = await filtered.select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await filtered.select([
    'config_id',
    'config_name',
    'config_key',
    'config_value',
    'remark',
    formatTime('create_time').as('create_time'),
  ]).orderBy('config_id', 'desc').limit(pageSize).offset(offset).execute()
  return {
    rows: rows.map(row => ({
      configId: Number(row.config_id),
      configName: String(row.config_name),
      configKey: String(row.config_key),
      configValue: String(row.config_value),
      remark: String(row.remark || ''),
      createTime: String(row.create_time || ''),
    })),
    total: Number(totalRow.total || 0),
    page,
    pageSize,
  }
}

export async function createConfig(event: H3Event, body: Record<string, unknown>) {
  const form = formOf(body)
  const db = useKysely()
  const exists = await db.selectFrom('sys_config').select('config_id').where('config_key', '=', form.configKey).executeTakeFirst()
  if (exists) apiFail(400, '参数键名已存在')
  const result = await db.insertInto('sys_config').values({
    config_name: form.configName,
    config_key: form.configKey,
    config_value: form.configValue,
    remark: form.remark,
  }).executeTakeFirstOrThrow()
  return { configId: insertId(result) }
}

export async function updateConfig(event: H3Event, body: Record<string, unknown>) {
  const configId = asInt(body.configId)
  if (!configId) apiFail(400, '缺少参数')
  const form = formOf(body)
  const db = useKysely()
  const exists = await db.selectFrom('sys_config').select('config_id')
    .where('config_key', '=', form.configKey)
    .where('config_id', '<>', configId)
    .executeTakeFirst()
  if (exists) apiFail(400, '参数键名已存在')
  await db.updateTable('sys_config').set({
    config_name: form.configName,
    config_key: form.configKey,
    config_value: form.configValue,
    remark: form.remark,
  }).where('config_id', '=', configId).execute()
  return { ok: true }
}

export async function removeConfig(event: H3Event, configId: number) {
  if (!configId) apiFail(400, '缺少参数')
  const db = useKysely()
  const row = await db.selectFrom('sys_config').select('config_key').where('config_id', '=', configId).executeTakeFirst()
  if (!row) apiFail(404, '参数不存在')
  if (row.config_key.startsWith('sys.')) apiFail(400, '系统内置参数不能删除')
  await db.deleteFrom('sys_config').where('config_id', '=', configId).execute()
  return { ok: true }
}
