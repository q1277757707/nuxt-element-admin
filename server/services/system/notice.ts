import type { H3Event } from 'h3'

function noticeForm(body: Record<string, unknown>) {
  const form = check(body, {
    title: { label: '标题', required: true, max: 100 },
    content: { label: '内容', max: 2000 },
    status: { label: '状态', type: 'int', oneOf: [0, 1] },
  })
  return { title: form.title, content: form.content, status: form.status }
}

export async function listNotices(event: H3Event) {
  requirePerm(event, 'system:notice:list')
  const { query, page, pageSize, offset } = pageParams(event)
  const title = asText(query.title)
  const filtered = useKysely().selectFrom('sys_notice').$if(Boolean(title), qb => qb.where(like('title', title)))
  const totalRow = await filtered.select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await filtered
    .select(['notice_id', 'title', 'content', 'status', 'create_by', formatTime('create_time').as('create_time')])
    .orderBy('notice_id', 'desc')
    .limit(pageSize)
    .offset(offset)
    .execute()
  return {
    rows: rows.map(row => ({
      noticeId: Number(row.notice_id),
      title: String(row.title),
      content: String(row.content || ''),
      status: Number(row.status),
      createBy: String(row.create_by || ''),
      createTime: String(row.create_time || ''),
    })),
    total: Number(totalRow.total || 0),
    page,
    pageSize,
  }
}

export async function createNotice(event: H3Event, body: Record<string, unknown>) {
  const user = requirePerm(event, 'system:notice:add')
  const form = noticeForm(body)
  const result = await useKysely().insertInto('sys_notice').values({
    ...form,
    create_by: user.username,
  }).executeTakeFirstOrThrow()
  return { noticeId: insertId(result) }
}

export async function updateNotice(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'system:notice:edit')
  const noticeId = asInt(body.noticeId)
  if (!noticeId) apiFail(400, '缺少公告')
  const form = noticeForm(body)
  await useKysely().updateTable('sys_notice').set(form).where('notice_id', '=', noticeId).execute()
  return { ok: true }
}

export async function removeNotice(event: H3Event, noticeId: number) {
  requirePerm(event, 'system:notice:remove')
  if (!noticeId) apiFail(400, '缺少公告')
  const db = useKysely()
  await db.deleteFrom('sys_notice_user').where('notice_id', '=', noticeId).execute()
  await db.deleteFrom('sys_notice').where('notice_id', '=', noticeId).execute()
  return { ok: true }
}

export async function noticeInbox(event: H3Event) {
  const user = requireUser(event)
  const db = useKysely()
  const rows = await db.selectFrom('sys_notice')
    .select(['notice_id', 'title', 'content', formatTime('create_time').as('create_time')])
    .where('status', '=', 0)
    .orderBy('notice_id', 'desc')
    .limit(20)
    .execute()
  const reads = rows.length
    ? await db.selectFrom('sys_notice_user').select('notice_id').where('user_id', '=', user.userId).where('notice_id', 'in', rows.map(row => Number(row.notice_id))).execute()
    : []
  const readIds = new Set(reads.map(row => Number(row.notice_id)))
  const list = rows.map(row => ({
    noticeId: Number(row.notice_id),
    title: String(row.title),
    content: String(row.content || ''),
    createTime: String(row.create_time || ''),
    read: readIds.has(Number(row.notice_id)),
  }))
  return { unread: list.filter(item => !item.read).length, rows: list }
}

export async function readNotice(event: H3Event, noticeId: number) {
  const user = requireUser(event)
  if (!noticeId) apiFail(400, '缺少公告')
  await useKysely().insertInto('sys_notice_user').ignore().values({
    notice_id: noticeId,
    user_id: user.userId,
  }).execute()
  return { ok: true }
}
