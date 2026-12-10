import type { H3Event } from 'h3'
import { sql } from 'kysely'
import { enqueue, jobCatalog, jobReady, processJobs, retryJob, runDueSchedules } from '@@/server/utils/queue'
import { planInterval, planText, readPlan, storedPlan } from '@@/server/utils/schedule-plan'

function jsonObject(value: unknown, label: string) {
  const text = asText(value) || '{}'
  if (text.length > 2000) apiFail(400, `${label}过长`)
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  }
  catch {
    apiFail(400, `${label}不是合法 JSON`)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) apiFail(400, `${label}必须是 JSON 对象`)
  return parsed as Record<string, unknown>
}

function handlerOf(value: unknown) {
  const id = asText(value)
  if (!jobReady(id)) apiFail(400, '请选择已注册的本地函数')
  return id
}

function presentSchedule(row: {
  schedule_id: number
  name: string
  handler: string
  interval_minutes: number
  plan: string
  payload: string
  status: number
  remark: string
  last_run: string | null
}) {
  const plan = storedPlan(String(row.plan || ''), Number(row.interval_minutes) || 60)
  return {
    scheduleId: Number(row.schedule_id),
    name: String(row.name),
    handler: String(row.handler),
    ready: jobReady(String(row.handler)),
    plan,
    planText: planText(plan),
    payload: String(row.payload || '{}'),
    status: Number(row.status),
    remark: String(row.remark || ''),
    lastRun: String(row.last_run || ''),
  }
}

export async function listSchedules(event: H3Event) {
  requirePerm(event, 'monitor:schedule:list')
  const rows = await useKysely().selectFrom('sys_schedule')
    .select([
      'schedule_id', 'name', 'handler', 'interval_minutes', 'plan', 'payload', 'status', 'remark',
      formatTime('last_run').as('last_run'),
    ])
    .orderBy('schedule_id')
    .execute()
  return { rows: rows.map(row => presentSchedule(row)), handlers: jobCatalog() }
}

export async function updateSchedule(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'monitor:schedule:run')
  const form = check(body, {
    scheduleId: { label: '任务', type: 'int', required: true, min: 1 },
    name: { label: '名称', required: true, max: 50 },
    status: { label: '状态', type: 'int', oneOf: [0, 1] },
    remark: { label: '备注', max: 200 },
  })
  const current = await useKysely().selectFrom('sys_schedule').select('schedule_id').where('schedule_id', '=', form.scheduleId).executeTakeFirst()
  if (!current) apiFail(404, '任务不存在')
  const plan = readPlan(body.plan)
  await useKysely().updateTable('sys_schedule').set({
    name: form.name,
    handler: handlerOf(body.handler),
    interval_minutes: planInterval(plan),
    plan: JSON.stringify(plan),
    payload: JSON.stringify(jsonObject(body.payload, '参数')),
    status: form.status,
    remark: form.remark,
  }).where('schedule_id', '=', form.scheduleId).execute()
  return { ok: true }
}

export async function createSchedule(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'monitor:schedule:run')
  const form = check(body, {
    name: { label: '名称', required: true, max: 50 },
    status: { label: '状态', type: 'int', oneOf: [0, 1] },
    remark: { label: '备注', max: 200 },
  })
  const plan = readPlan(body.plan)
  const result = await useKysely().insertInto('sys_schedule').values({
    name: form.name,
    handler: handlerOf(body.handler),
    interval_minutes: planInterval(plan),
    plan: JSON.stringify(plan),
    payload: JSON.stringify(jsonObject(body.payload, '参数')),
    status: form.status,
    remark: form.remark,
  }).executeTakeFirstOrThrow()
  return { id: insertId(result) }
}

export async function removeSchedule(event: H3Event, scheduleId: number) {
  requirePerm(event, 'monitor:schedule:run')
  if (!scheduleId) apiFail(400, '缺少任务')
  const current = await useKysely().selectFrom('sys_schedule').select('handler').where('schedule_id', '=', scheduleId).executeTakeFirst()
  if (!current) apiFail(404, '任务不存在')
  await useKysely().deleteFrom('sys_schedule').where('schedule_id', '=', scheduleId).execute()
  return { ok: true }
}

export async function runSchedule(event: H3Event, scheduleId: number) {
  requirePerm(event, 'monitor:schedule:run')
  if (scheduleId) {
    const row = await useKysely().selectFrom('sys_schedule').select(['handler', 'payload']).where('schedule_id', '=', scheduleId).executeTakeFirst()
    if (!row) apiFail(404, '任务不存在')
    let payload: Record<string, unknown> = {}
    try {
      payload = JSON.parse(String(row.payload || '{}')) as Record<string, unknown>
    }
    catch {
      payload = {}
    }
    await enqueue(String(row.handler), payload)
    await sql`UPDATE sys_schedule SET last_run = NOW() WHERE schedule_id = ${scheduleId}`.execute(useKysely())
  }
  else {
    await runDueSchedules()
  }
  return processJobs()
}

export async function listJobs(event: H3Event) {
  requirePerm(event, 'monitor:job:list')
  const { page, pageSize, offset } = pageParams(event)
  const db = useKysely()
  const totalRow = await db.selectFrom('sys_job').select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await db.selectFrom('sys_job')
    .select(['job_id', 'name', 'payload', 'status', 'attempts', 'error_msg', formatTime('create_time').as('create_time'), formatTime('finish_time').as('finish_time')])
    .orderBy('job_id', 'desc')
    .limit(pageSize)
    .offset(offset)
    .execute()
  return {
    rows: rows.map(row => ({
      jobId: Number(row.job_id),
      name: String(row.name),
      payload: String(row.payload || ''),
      status: Number(row.status),
      attempts: Number(row.attempts),
      errorMsg: String(row.error_msg || ''),
      createTime: String(row.create_time || ''),
      finishTime: String(row.finish_time || ''),
    })),
    total: Number(totalRow.total || 0),
    page,
    pageSize,
  }
}

export async function retryJobRoute(event: H3Event, jobId: number) {
  requirePerm(event, 'monitor:job:list')
  return retryJob(jobId)
}
