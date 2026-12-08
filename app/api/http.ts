import { API_OK, isApiResult } from '@@/shared/types/api'

type FetchOptions = NonNullable<Parameters<typeof $fetch>[1]>

/** 解包后的请求函数，泛型表示 data 字段类型 */
export type ApiFetchFn = <T = unknown>(url: string, options?: FetchOptions) => Promise<T>

/** ofetch 的 body 不接受 unknown，表单提交统一用 JSON 对象 */
type ApiBody = Record<string, any>

function apiError(message: string, code?: number) {
  const err = new Error(message) as Error & { data?: { message: string, code?: number } }
  err.data = { message, code }
  return err
}

export function unwrapApiResult<T>(payload: unknown): T {
  if (!isApiResult(payload)) return payload as T
  if (payload.code !== API_OK) throw apiError(payload.msg || '请求失败', payload.code)
  return payload.data as T
}

export function bindApiFetch(fetch: typeof $fetch): ApiFetchFn {
  const request = async <T = unknown>(url: string, options?: FetchOptions) => {
    try {
      const payload = await fetch(url, { credentials: 'include', ...options })
      return unwrapApiResult<T>(payload)
    }
    catch (error: any) {
      const payload = error?.data
      if (isApiResult(payload)) throw apiError(payload.msg || '请求失败', payload.code)
      if (payload && typeof payload === 'object' && typeof payload.msg === 'string') {
        throw apiError(payload.msg, (payload as { code?: number }).code)
      }
      throw error
    }
  }
  return request
}

export const apiFetch = bindApiFetch($fetch)

export function createHttp(fetch: typeof $fetch) {
  const call = bindApiFetch(fetch)

  function apiGet<T>(url: string, query?: Record<string, any>) {
    return call<T>(url, { query })
  }

  function apiPost<T>(url: string, body?: ApiBody) {
    return call<T>(url, { method: 'POST', body })
  }

  function apiPut<T>(url: string, body?: ApiBody) {
    return call<T>(url, { method: 'PUT', body })
  }

  function apiDelete<T>(url: string) {
    return call<T>(url, { method: 'DELETE' })
  }

  /** 有主键走 PUT，没有走 POST */
  function apiSave<T>(url: string, body: ApiBody, idKey: string) {
    const id = Number(body[idKey] || 0)
    return id ? apiPut<T>(url, body) : apiPost<T>(url, body)
  }

  return { apiGet, apiPost, apiPut, apiDelete, apiSave }
}

const http = createHttp($fetch)

export const apiGet = http.apiGet
export const apiPost = http.apiPost
export const apiPut = http.apiPut
export const apiDelete = http.apiDelete
export const apiSave = http.apiSave
