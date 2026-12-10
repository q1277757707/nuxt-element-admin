import { apiFail, asInt, asText } from '@@/server/utils/http'

const minuteEvery = [1, 2, 3, 5, 10, 15, 20, 30]
const hourEvery = [1, 2, 3, 4, 6, 8, 12]
const weekOrder = [1, 2, 3, 4, 5, 6, 0]
const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export type SchedulePlan =
  | { mode: 'minute', every: number }
  | { mode: 'hour', every: number, minute: number }
  | { mode: 'day', hour: number, minute: number }
  | { mode: 'week', days: number[], hour: number, minute: number }
  | { mode: 'month', day: number, hour: number, minute: number }

function clock(hour: number, minute: number) {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

function inRange(value: number, min: number, max: number) {
  return value >= min && value <= max
}

/** 把面板提交的执行时间收成固定结构。非法选项直接拒绝。 */
export function readPlan(value: unknown): SchedulePlan {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
  const mode = asText(source.mode)
  const every = asInt(source.every)
  const minute = asInt(source.minute)
  const hour = asInt(source.hour)
  const day = asInt(source.day)
  if (mode === 'minute') {
    if (!minuteEvery.includes(every)) apiFail(400, '请选择分钟间隔')
    return { mode, every }
  }
  if (mode === 'hour') {
    if (!hourEvery.includes(every)) apiFail(400, '请选择小时间隔')
    if (!inRange(minute, 0, 59)) apiFail(400, '请选择分钟')
    return { mode, every, minute }
  }
  if (mode === 'day') {
    if (!inRange(hour, 0, 23) || !inRange(minute, 0, 59)) apiFail(400, '请选择时间')
    return { mode, hour, minute }
  }
  if (mode === 'week') {
    const days = Array.isArray(source.days)
      ? [...new Set(source.days.map(item => asInt(item)))].filter(item => inRange(item, 0, 6))
      : []
    days.sort((left, right) => weekOrder.indexOf(left) - weekOrder.indexOf(right))
    if (!days.length) apiFail(400, '请选择星期')
    if (!inRange(hour, 0, 23) || !inRange(minute, 0, 59)) apiFail(400, '请选择时间')
    return { mode, days, hour, minute }
  }
  if (mode === 'month') {
    if (!inRange(day, 1, 31)) apiFail(400, '请选择日期')
    if (!inRange(hour, 0, 23) || !inRange(minute, 0, 59)) apiFail(400, '请选择时间')
    return { mode, day, hour, minute }
  }
  apiFail(400, '请选择执行时间')
}

export function planText(plan: SchedulePlan) {
  if (plan.mode === 'minute') return `每隔 ${plan.every} 分钟`
  if (plan.mode === 'hour') return plan.every === 1 ? `每小时的 ${String(plan.minute).padStart(2, '0')} 分` : `每隔 ${plan.every} 小时，在第 ${plan.minute} 分`
  if (plan.mode === 'day') return `每天 ${clock(plan.hour, plan.minute)}`
  if (plan.mode === 'week') return `每${plan.days.map(day => weekNames[day] || '').join('、')} ${clock(plan.hour, plan.minute)}`
  return `每月 ${plan.day} 日 ${clock(plan.hour, plan.minute)}`
}

export function planInterval(plan: SchedulePlan) {
  if (plan.mode === 'minute') return plan.every
  if (plan.mode === 'hour') return plan.every * 60
  if (plan.mode === 'day') return 1440
  if (plan.mode === 'week') return 10080
  return 43200
}

function fallbackPlan(intervalMinutes: number): SchedulePlan {
  if (intervalMinutes >= 60 && intervalMinutes % 60 === 0 && hourEvery.includes(intervalMinutes / 60)) {
    return { mode: 'hour', every: intervalMinutes / 60, minute: 0 }
  }
  const every = minuteEvery.includes(intervalMinutes) ? intervalMinutes : 60
  if (minuteEvery.includes(every)) return { mode: 'minute', every }
  return { mode: 'hour', every: 1, minute: 0 }
}

export function storedPlan(raw: string, intervalMinutes: number): SchedulePlan {
  try {
    const parsed = JSON.parse(raw || '')
    if (parsed && typeof parsed === 'object') return readPlan(parsed)
  }
  catch {
    // 旧数据没有执行时间时，按原来的间隔换算。
  }
  return fallbackPlan(intervalMinutes)
}

function sameMinute(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate()
    && left.getHours() === right.getHours()
    && left.getMinutes() === right.getMinutes()
}

export function clockDate(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  const text = asText(value)
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), 0)
}

/** 按钟点判断这一分钟该不该跑。同一分钟已经跑过就跳过。 */
export function planDue(plan: SchedulePlan, now: Date, lastRun: Date | null) {
  if (lastRun && sameMinute(lastRun, now)) return false
  const minute = now.getMinutes()
  const hour = now.getHours()
  if (plan.mode === 'minute') return minute % plan.every === 0
  if (plan.mode === 'hour') return hour % plan.every === 0 && minute === plan.minute
  if (plan.mode === 'day') return hour === plan.hour && minute === plan.minute
  if (plan.mode === 'week') return plan.days.includes(now.getDay()) && hour === plan.hour && minute === plan.minute
  return now.getDate() === plan.day && hour === plan.hour && minute === plan.minute
}
