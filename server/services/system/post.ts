import type { H3Event } from 'h3'

function mapPost(row: {
  post_id: number
  post_code: string
  post_name: string
  post_sort: number
  status: number
  remark: string
  create_time: string
}) {
  return {
    postId: Number(row.post_id),
    postCode: String(row.post_code),
    postName: String(row.post_name),
    postSort: Number(row.post_sort),
    status: Number(row.status),
    remark: String(row.remark || ''),
    createTime: String(row.create_time || ''),
  }
}

function formOf(body: Record<string, unknown>) {
  const postCode = asText(body.postCode)
  const postName = asText(body.postName)
  const postSort = asInt(body.postSort)
  const status = asInt(body.status) === 1 ? 1 : 0
  const remark = asText(body.remark)
  if (!/^[A-Za-z0-9_]{2,64}$/.test(postCode)) apiFail(400, '岗位编码需为 2-64 位字母、数字或下划线')
  if (!postName || postName.length > 50) apiFail(400, '请填写岗位名称')
  if (remark.length > 500) apiFail(400, '备注过长')
  return { postCode, postName, postSort, status, remark }
}

export async function listPostOptions(_event: H3Event) {
  const rows = await useKysely()
    .selectFrom('sys_post')
    .select(['post_id', 'post_name', 'status'])
    .orderBy('post_sort')
    .orderBy('post_id')
    .execute()
  return { rows: rows.map(row => ({ postId: Number(row.post_id), postName: String(row.post_name), status: Number(row.status) })) }
}

export async function listPosts(event: H3Event) {
  const { query, page, pageSize, offset } = pageParams(event)
  const postName = asText(query.postName)
  const postCode = asText(query.postCode)
  const status = asText(query.status)
  const filtered = useKysely()
    .selectFrom('sys_post')
    .$if(Boolean(postName), qb => qb.where(like('post_name', postName)))
    .$if(Boolean(postCode), qb => qb.where(like('post_code', postCode)))
    .$if(status === '0' || status === '1', qb => qb.where('status', '=', Number(status)))
  const totalRow = await filtered.select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await filtered
    .select([
      'post_id',
      'post_code',
      'post_name',
      'post_sort',
      'status',
      'remark',
      formatTime('create_time').as('create_time'),
    ])
    .orderBy('post_sort')
    .orderBy('post_id')
    .limit(pageSize)
    .offset(offset)
    .execute()
  return { rows: rows.map(mapPost), total: Number(totalRow.total || 0), page, pageSize }
}

export async function createPost(event: H3Event, body: Record<string, unknown>) {
  const form = formOf(body)
  const db = useKysely()
  const exists = await db.selectFrom('sys_post').select('post_id').where('post_code', '=', form.postCode).executeTakeFirst()
  if (exists) apiFail(400, '岗位编码已存在')
  const result = await db.insertInto('sys_post').values({
    post_code: form.postCode,
    post_name: form.postName,
    post_sort: form.postSort,
    status: form.status,
    remark: form.remark,
  }).executeTakeFirstOrThrow()
  return { postId: insertId(result) }
}

export async function updatePost(event: H3Event, body: Record<string, unknown>) {
  const postId = asInt(body.postId)
  if (!postId) apiFail(400, '缺少岗位')
  const form = formOf(body)
  const db = useKysely()
  const exists = await db.selectFrom('sys_post').select('post_id')
    .where('post_code', '=', form.postCode)
    .where('post_id', '<>', postId)
    .executeTakeFirst()
  if (exists) apiFail(400, '岗位编码已存在')
  await db.updateTable('sys_post').set({
    post_code: form.postCode,
    post_name: form.postName,
    post_sort: form.postSort,
    status: form.status,
    remark: form.remark,
  }).where('post_id', '=', postId).execute()
  return { ok: true }
}

export async function removePost(event: H3Event, postId: number) {
  if (!postId) apiFail(400, '缺少岗位')
  const db = useKysely()
  const used = await db.selectFrom('sys_user_post').select('user_id').where('post_id', '=', postId).executeTakeFirst()
  if (used) apiFail(400, '岗位已分配给用户，不能删除')
  await db.deleteFrom('sys_post').where('post_id', '=', postId).execute()
  return { ok: true }
}
