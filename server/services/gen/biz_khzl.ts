import type { H3Event } from 'h3'
import { sql } from 'kysely'

function formOf(body: Record<string, unknown>) {
  return check(body, {
    title: { label: '标题', required: true, max: 100 },
    fczh: { label: '房产证号', required: true, max: 100 },
    xmmc: { label: '项目名称', required: true, max: 100 },
  })
}

export async function listBizKhzl(event: H3Event) {
  requirePerm(event, 'gen:biz_khzl:list')
  const { query, page, pageSize, offset } = pageParams(event)
  const parts = [sql`1 = 1`]
  const title = asText(query.title)
  if (title) parts.push(sql`title LIKE ${likePattern(title)}`)
  const where = sql.join(parts, sql` AND `)
  const db = useKysely()
  const total = await sql<{ total: number }>`SELECT COUNT(*) AS total FROM biz_khzl WHERE ${where}`.execute(db)
  const rows = await sql<Record<string, unknown>>`
    SELECT id, title, fczh, xmmc, DATE_FORMAT(create_time, '%Y-%m-%d %H:%i:%s') AS create_time
    FROM biz_khzl
    WHERE ${where}
    ORDER BY id DESC
    LIMIT ${pageSize} OFFSET ${offset}
  `.execute(db)
  return {
    rows: rows.rows.map(row => ({
      id: Number(row.id ?? 0),
      title: String(row.title ?? ''),
      fczh: String(row.fczh ?? ''),
      xmmc: String(row.xmmc ?? ''),
      createTime: String(row.create_time ?? ''),
    })),
    total: Number(total.rows[0]?.total || 0),
    page,
    pageSize,
  }
}

export async function createBizKhzl(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'gen:biz_khzl:add')
  const form = formOf(body)
  const result = await sql`INSERT INTO biz_khzl (title, fczh, xmmc) VALUES (${form.title}, ${form.fczh}, ${form.xmmc})`.execute(useKysely())
  return { id: Number(result.insertId || 0) }
}

export async function updateBizKhzl(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'gen:biz_khzl:edit')
  const id = asInt(body.id)
  if (!id) apiFail(400, '缺少主键')
  const form = formOf(body)
  await sql`UPDATE biz_khzl SET title = ${form.title}, fczh = ${form.fczh}, xmmc = ${form.xmmc} WHERE id = ${id}`.execute(useKysely())
  return { ok: true }
}

export async function removeBizKhzl(event: H3Event, id: number) {
  requirePerm(event, 'gen:biz_khzl:remove')
  if (!id) apiFail(400, '缺少主键')
  await sql`DELETE FROM biz_khzl WHERE id = ${id}`.execute(useKysely())
  return { ok: true }
}

export async function exportBizKhzl(event: H3Event) {
  requirePerm(event, 'gen:biz_khzl:export')
  const rows = await sql<Record<string, unknown>>`SELECT id, title, fczh, xmmc, DATE_FORMAT(create_time, '%Y-%m-%d %H:%i:%s') AS create_time FROM biz_khzl ORDER BY id DESC LIMIT 5000`.execute(useKysely())
  const header = ["id","title","fczh","xmmc","create_time"]
  const lines = rows.rows.map(row => header.map((key) => {
    const text = String(row[key] ?? '')
    return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
  }).join(','))
  return { filename: 'biz_khzl.csv', csv: '\uFEFF' + header.join(',') + '\n' + lines.join('\n') }
}
