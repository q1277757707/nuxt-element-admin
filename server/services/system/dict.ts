import type { H3Event } from 'h3'

function typeForm(body: Record<string, unknown>) {
  const dictName = asText(body.dictName)
  const dictType = asText(body.dictType)
  const status = asInt(body.status) === 1 ? 1 : 0
  const remark = asText(body.remark)
  if (!dictName) apiFail(400, '请填写字典名称')
  if (!/^[a-z][a-z0-9_]{1,98}$/.test(dictType)) apiFail(400, '字典类型需为小写字母、数字或下划线')
  return { dictName, dictType, status, remark }
}

function dataForm(body: Record<string, unknown>) {
  const dictType = asText(body.dictType)
  const dictLabel = asText(body.dictLabel)
  const dictValue = asText(body.dictValue)
  const dictSort = asInt(body.dictSort)
  const status = asInt(body.status) === 1 ? 1 : 0
  const remark = asText(body.remark)
  if (!dictType || !dictLabel || !dictValue) apiFail(400, '请填写字典类型、标签和键值')
  return { dictType, dictLabel, dictValue, dictSort, status, remark }
}

async function assertType(dictType: string) {
  const row = await useKysely().selectFrom('sys_dict_type').select('dict_id').where('dict_type', '=', dictType).executeTakeFirst()
  if (!row) apiFail(400, '字典类型不存在')
}

export async function listDictTypes(event: H3Event) {
  const { query, page, pageSize, offset } = pageParams(event)
  const dictName = asText(query.dictName)
  const dictType = asText(query.dictType)
  const filtered = useKysely()
    .selectFrom('sys_dict_type')
    .$if(Boolean(dictName), qb => qb.where(like('dict_name', dictName)))
    .$if(Boolean(dictType), qb => qb.where(like('dict_type', dictType)))
  const totalRow = await filtered.select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await filtered.select([
    'dict_id',
    'dict_name',
    'dict_type',
    'status',
    'remark',
    formatTime('create_time').as('create_time'),
  ]).orderBy('dict_id', 'desc').limit(pageSize).offset(offset).execute()
  return {
    rows: rows.map(row => ({
      dictId: Number(row.dict_id),
      dictName: String(row.dict_name),
      dictType: String(row.dict_type),
      status: Number(row.status),
      remark: String(row.remark || ''),
      createTime: String(row.create_time || ''),
    })),
    total: Number(totalRow.total || 0),
    page,
    pageSize,
  }
}

export async function listDictData(event: H3Event) {
  requireUser(event)
  const { query, page, pageSize, offset } = pageParams(event)
  const dictType = asText(query.dictType)
  if (!dictType) return { rows: [], total: 0 }
  const label = asText(query.dictLabel)
  const filtered = useKysely()
    .selectFrom('sys_dict_data')
    .where('dict_type', '=', dictType)
    .$if(Boolean(label), qb => qb.where(like('dict_label', label)))
  const totalRow = await filtered.select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await filtered.select([
    'dict_code',
    'dict_type',
    'dict_label',
    'dict_value',
    'dict_sort',
    'status',
    'remark',
  ]).orderBy('dict_sort').orderBy('dict_code').limit(pageSize).offset(offset).execute()
  return {
    rows: rows.map(row => ({
      dictCode: Number(row.dict_code),
      dictType: String(row.dict_type),
      dictLabel: String(row.dict_label),
      dictValue: String(row.dict_value),
      dictSort: Number(row.dict_sort),
      status: Number(row.status),
      remark: String(row.remark || ''),
    })),
    total: Number(totalRow.total || 0),
    page,
    pageSize,
  }
}

export async function createDictType(event: H3Event, body: Record<string, unknown>) {
  const form = typeForm(body)
  const db = useKysely()
  const exists = await db.selectFrom('sys_dict_type').select('dict_id').where('dict_type', '=', form.dictType).executeTakeFirst()
  if (exists) apiFail(400, '字典类型已存在')
  const result = await db.insertInto('sys_dict_type').values({
    dict_name: form.dictName,
    dict_type: form.dictType,
    status: form.status,
    remark: form.remark,
  }).executeTakeFirstOrThrow()
  return { dictId: insertId(result) }
}

export async function updateDictType(event: H3Event, body: Record<string, unknown>) {
  const dictId = asInt(body.dictId)
  if (!dictId) apiFail(400, '缺少字典')
  const form = typeForm(body)
  const db = useKysely()
  const exists = await db.selectFrom('sys_dict_type').select('dict_id')
    .where('dict_type', '=', form.dictType)
    .where('dict_id', '<>', dictId)
    .executeTakeFirst()
  if (exists) apiFail(400, '字典类型已存在')
  const current = await db.selectFrom('sys_dict_type').select('dict_type').where('dict_id', '=', dictId).executeTakeFirst()
  if (!current) apiFail(404, '字典不存在')
  await db.transaction().execute(async (trx) => {
    await trx.updateTable('sys_dict_type').set({
      dict_name: form.dictName,
      dict_type: form.dictType,
      status: form.status,
      remark: form.remark,
    }).where('dict_id', '=', dictId).execute()
    if (current.dict_type !== form.dictType) {
      await trx.updateTable('sys_dict_data').set({ dict_type: form.dictType }).where('dict_type', '=', current.dict_type).execute()
    }
  })
  return { ok: true }
}

export async function removeDictType(event: H3Event, dictId: number) {
  if (!dictId) apiFail(400, '缺少字典')
  const db = useKysely()
  const current = await db.selectFrom('sys_dict_type').select('dict_type').where('dict_id', '=', dictId).executeTakeFirst()
  if (!current) apiFail(404, '字典不存在')
  if (current.dict_type.startsWith('sys_')) apiFail(400, '系统内置字典不能删除')
  await db.deleteFrom('sys_dict_data').where('dict_type', '=', current.dict_type).execute()
  await db.deleteFrom('sys_dict_type').where('dict_id', '=', dictId).execute()
  return { ok: true }
}

export async function createDictData(event: H3Event, body: Record<string, unknown>) {
  const form = dataForm(body)
  await assertType(form.dictType)
  const result = await useKysely().insertInto('sys_dict_data').values({
    dict_type: form.dictType,
    dict_label: form.dictLabel,
    dict_value: form.dictValue,
    dict_sort: form.dictSort,
    status: form.status,
    remark: form.remark,
  }).executeTakeFirstOrThrow()
  return { dictCode: insertId(result) }
}

export async function updateDictData(event: H3Event, body: Record<string, unknown>) {
  const dictCode = asInt(body.dictCode)
  if (!dictCode) apiFail(400, '缺少字典数据')
  const form = dataForm(body)
  await assertType(form.dictType)
  await useKysely().updateTable('sys_dict_data').set({
    dict_label: form.dictLabel,
    dict_value: form.dictValue,
    dict_sort: form.dictSort,
    status: form.status,
    remark: form.remark,
  }).where('dict_code', '=', dictCode).execute()
  return { ok: true }
}

export async function removeDictData(event: H3Event, dictCode: number) {
  if (!dictCode) apiFail(400, '缺少字典数据')
  await useKysely().deleteFrom('sys_dict_data').where('dict_code', '=', dictCode).execute()
  return { ok: true }
}
