import type { H3Event } from 'h3'
import { isApiResult } from '@@/shared/types/api'

export function apiFail(statusCode: number, message: string): never {
  throw createError({
    statusCode,
    statusMessage: 'Request Failed',
    data: { message },
  })
}

export function rethrow(error: unknown): never {
  if (error && typeof error === 'object' && 'statusCode' in error) throw error
  apiFail(500, error instanceof Error ? error.message : '请求失败')
}

export function asText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

export function asInt(value: unknown) {
  const number = Number(value)
  return Number.isInteger(number) ? number : 0
}

export function numList(value: unknown) {
  if (!Array.isArray(value)) return []
  return [...new Set(value.map(item => Number(item)).filter(item => Number.isInteger(item) && item > 0))]
}

export function likePattern(value: string) {
  return `%${value.replace(/[\\%_]/g, char => `\\${char}`)}%`
}

export function pageParams(event: H3Event) {
  const query = getQuery(event)
  const page = Math.max(1, asInt(query.page) || 1)
  const pageSize = Math.min(100, Math.max(1, asInt(query.pageSize) || 10))
  return { query, page, pageSize, offset: (page - 1) * pageSize }
}

export async function readJson(event: H3Event) {
  const body = await readBody(event)
  return body && typeof body === 'object' ? body as Record<string, unknown> : {}
}

export function hideSecrets(body: Record<string, unknown>) {
  const copy = { ...body }
  if ('password' in copy) copy.password = '***'
  return copy
}

export function paramId(event: H3Event) {
  return asInt(getRouterParam(event, 'id'))
}

function apiErrorBody(error: unknown) {
  if (error && typeof error === 'object' && 'statusCode' in error) {
    const current = error as { statusCode?: number, statusMessage?: string, data?: { message?: string } }
    const statusCode = Number(current.statusCode || 500)
    const msg = current.data?.message || current.statusMessage || '请求失败'
    return { statusCode, body: { code: statusCode, msg, data: null } }
  }
  return { statusCode: 500, body: { code: 500, msg: error instanceof Error ? error.message : '请求失败', data: null } }
}

export function apiRoute(handler: (event: H3Event) => Promise<unknown>) {
  return defineEventHandler(async (event) => {
    try {
      const result = await handler(event)
      if (isApiResult(result)) return result
      return apiOk(result)
    }
    catch (error) {
      const { statusCode, body } = apiErrorBody(error)
      setResponseStatus(event, statusCode)
      return body
    }
  })
}
