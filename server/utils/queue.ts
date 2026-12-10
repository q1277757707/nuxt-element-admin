import { sql } from 'kysely'
import { clockDate, planDue, storedPlan } from '@@/server/utils/schedule-plan'

type JobRow = {
  job_id: number
  name: string
  payload: string
  attempts: number
}

export type JobHandler = (payload: Record<string, unknown>) => Promise<void>

export type JobOptions = {
  title?: string
  remark?: string
}

type JobMeta = {
  title: string
  remark: string
}

const handlers = new Map<string, JobHandler>()
const metas = new Map<string, JobMeta>()

/** 注册本地函数。name 是面板里选择的标识，定时任务保存的参数会传给 handle。 */
export function registerJob(name: string, handle: JobHandler, options: JobOptions = {}) {
  if (!/^[a-z][a-z0-9._-]{0,48}$/.test(name)) throw new Error(`标识不合法: ${name}`)
  handlers.set(name, handle)
  metas.set(name, {
    title: (options.title || name).slice(0, 50),
    remark: (options.remark || '').slice(0, 200),
  })
}

export function jobReady(name: string) {
  return handlers.has(name)
}

export function jobCatalog() {
  return [...metas.entries()].map(([id, meta]) => ({
    id,
    title: meta.title,
    remark: meta.remark,
  }))
}

registerJob('log.purge', async (payload) => {
  const days = Math.min(3650, Math.max(1, asInt(payload.days) || 30))
  const db = useKysely()
  await sql`DELETE FROM sys_oper_log WHERE oper_time < DATE_SUB(NOW(), INTERVAL ${days} DAY)`.execute(db)
  await sql`DELETE FROM sys_logininfor WHERE login_time < DATE_SUB(NOW(), INTERVAL ${days} DAY)`.execute(db)
}, {
  title: '清理过期日志',
  remark: '参数 days 是保留天数，例如 {"days":30}',
})

export async function enqueue(name: string, payload: Record<string, unknown> = {}) {
  if (!handlers.has(name)) apiFail(400, `任务 ${name} 没有对应处理器`)
  const result = await useKysely().insertInto('sys_job').values({
    name,
    payload: JSON.stringify(payload).slice(0, 2000),
    status: 0,
    attempts: 0,
    error_msg: '',
    finish_time: null,
  }).executeTakeFirstOrThrow()
  return { jobId: insertId(result) }
}

export async function runDueSchedules() {
  const db = useKysely()
  const due = await sql<{ schedule_id: number, handler: string, payload: string, plan: string, interval_minutes: number, last_run: Date | string | null }>`
    SELECT schedule_id, handler, payload, plan, interval_minutes, last_run
    FROM sys_schedule
    WHERE status = 0
  `.execute(db)
  const now = new Date()
  const queued: number[] = []
  for (const row of due.rows) {
    const plan = storedPlan(String(row.plan || ''), Number(row.interval_minutes) || 60)
    if (!planDue(plan, now, clockDate(row.last_run))) continue
    let payload: Record<string, unknown> = {}
    try {
      payload = JSON.parse(row.payload || '{}') as Record<string, unknown>
    }
    catch {
      payload = {}
    }
    if (!handlers.has(row.handler)) continue
    const job = await enqueue(row.handler, payload)
    queued.push(job.jobId)
    await sql`UPDATE sys_schedule SET last_run = NOW() WHERE schedule_id = ${row.schedule_id}`.execute(db)
  }
  return { queued }
}

export async function processJobs(limit = 10) {
  const db = useKysely()
  const jobs = await db.selectFrom('sys_job')
    .select(['job_id', 'name', 'payload', 'attempts'])
    .where('status', '=', 0)
    .orderBy('job_id')
    .limit(limit)
    .execute()
  let done = 0
  for (const job of jobs as JobRow[]) {
    await db.updateTable('sys_job').set({ status: 1, attempts: Number(job.attempts) + 1 }).where('job_id', '=', job.job_id).execute()
    try {
      const payload = JSON.parse(job.payload || '{}') as Record<string, unknown>
      const handle = handlers.get(job.name)
      if (!handle) throw new Error('任务未注册')
      await handle(payload)
      await sql`UPDATE sys_job SET status = 2, error_msg = '', finish_time = NOW() WHERE job_id = ${job.job_id}`.execute(db)
      done += 1
    }
    catch (error) {
      const message = error instanceof Error ? error.message : '执行失败'
      await sql`UPDATE sys_job SET status = 3, error_msg = ${message.slice(0, 500)}, finish_time = NOW() WHERE job_id = ${job.job_id}`.execute(db)
    }
  }
  return { done, total: jobs.length }
}

export async function retryJob(jobId: number) {
  if (!jobId) apiFail(400, '缺少任务')
  await useKysely().updateTable('sys_job').set({ status: 0, error_msg: '', finish_time: null }).where('job_id', '=', jobId).execute()
  return processJobs(1)
}
