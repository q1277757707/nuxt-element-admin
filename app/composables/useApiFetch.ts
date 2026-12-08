import type { AsyncData, UseFetchOptions } from 'nuxt/app'
import { unwrapApiResult } from '~/api/http'

type UseApiFetchOptions<T> = Omit<UseFetchOptions<T>, 'transform'> & {
  transform?: (data: T) => T | Promise<T>
}

/** 与 useFetch 相同，但自动解包 { code, msg, data } 中的 data */
export function useApiFetch<T>(
  url: string | (() => string),
  options?: UseApiFetchOptions<T>,
): AsyncData<T | null, Error | null> {
  const { transform, ...rest } = options ?? {}
  const requestFetch = import.meta.server ? useRequestFetch() : undefined
  const result = useFetch(url, {
    credentials: 'include',
  ...(requestFetch ? { $fetch: requestFetch } : {}),
    ...rest,
    transform: (input: unknown) => {
      const data = unwrapApiResult<T>(input)
      return transform ? transform(data) : data
    },
  })
  return result as AsyncData<T | null, Error | null>
}
