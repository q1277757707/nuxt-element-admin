import type { H3Event } from 'h3'
import type { AuthUser } from './auth'

export function clientIp(event: H3Event) {
  return (getRequestIP(event, { xForwardedFor: true }) || '').slice(0, 64)
}

function clip(value: unknown, max = 2000) {
  try {
    const text = typeof value === 'string' ? value : JSON.stringify(value ?? '')
    return text.slice(0, max)
  }
  catch {
    return ''
  }
}

function failureText(error: unknown) {
  if (error && typeof error === 'object') {
    const data = (error as { data?: { message?: string } }).data
    if (data?.message) return data.message
    const message = (error as { message?: string }).message
    if (message) return message
  }
  return '操作失败'
}

export async function writeLoginLog(event: H3Event, username: string, status: number, msg: string) {
  try {
    await useKysely().insertInto('sys_logininfor').values({
      username: username.slice(0, 50),
      ipaddr: clientIp(event),
      status,
      msg: msg.slice(0, 255),
    }).execute()
  }
  catch {
    // 登录日志写失败时，不影响登录结果本身。
  }
}

async function saveOperLog(event: H3Event, title: string, businessType: number, operName: string, status: number, param: unknown, result: unknown, errorMsg: string, costTime: number) {
  try {
    await useKysely().insertInto('sys_oper_log').values({
      title: title.slice(0, 50),
      business_type: businessType,
      method: getMethod(event).slice(0, 10),
      oper_name: operName.slice(0, 50),
      oper_url: getRequestURL(event).pathname.slice(0, 255),
      oper_ip: clientIp(event),
      oper_param: clip(param),
      json_result: clip(result),
      status,
      error_msg: errorMsg.slice(0, 2000),
      cost_time: costTime,
    }).execute()
  }
  catch {
    // 操作日志写失败时，不覆盖原本的业务错误。
  }
}

export async function audited<T>(event: H3Event, title: string, businessType: number, param: unknown, fn: () => Promise<T>) {
  const started = Date.now()
  const user = event.context.authUser as AuthUser | undefined
  try {
    const result = await fn()
    await saveOperLog(event, title, businessType, user?.username || '', 0, param, result, '', Date.now() - started)
    return result
  }
  catch (error) {
    await saveOperLog(event, title, businessType, user?.username || '', 1, param, null, failureText(error), Date.now() - started)
    throw error
  }
}
