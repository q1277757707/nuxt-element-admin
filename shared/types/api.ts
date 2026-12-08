/** 成功固定为 1，失败一般为 HTTP 状态码（400、401、403 等） */
export const API_OK = 1

export interface ApiResult<T = unknown> {
  code: number
  msg: string
  data: T
}

export function isApiResult(value: unknown): value is ApiResult {
  return Boolean(value && typeof value === 'object' && 'code' in value && 'msg' in value && 'data' in value)
}
