import { createHttp } from '~/api/http'

/** SSR / 中间件里用，会带上 cookie */
export function useApi() {
  const fetcher = import.meta.server ? useRequestFetch() : $fetch
  return createHttp(fetcher)
}
