import { API_OK, type ApiResult } from '@@/shared/types/api'

export function apiOk<T>(data: T, msg = ''): ApiResult<T> {
  return { code: API_OK, msg, data }
}
