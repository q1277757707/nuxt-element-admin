import { createRouter, type H3Event } from 'h3'

export type Perm = string | string[]
export type Handler = (event: H3Event) => Promise<unknown>
export type BodyHandler = (event: H3Event, body: Record<string, unknown>) => Promise<unknown>
export type IdHandler = (event: H3Event, id: number) => Promise<unknown>
export type WriteOptions = { secret?: boolean, idKey?: string }

export interface Group {
  get: (path: string, handle: Handler, perm?: Perm) => void
  post: (path: string, title: string, handle: BodyHandler, perm: Perm, options?: WriteOptions) => void
  put: (path: string, title: string, handle: BodyHandler, perm: Perm, options?: WriteOptions) => void
  delete: (path: string, title: string, idKey: string, handle: IdHandler, perm: Perm) => void
  open: (method: 'get' | 'post' | 'put' | 'delete', path: string, handle: Handler) => void
}

export const apiRouter = createRouter({ preemptive: true })

function permit(event: H3Event, perm?: Perm) {
  if (perm != null) requirePerm(event, perm)
}

function auditPayload(event: H3Event, body: Record<string, unknown>, options?: WriteOptions) {
  const payload = options?.secret ? hideSecrets(body) : { ...body }
  if (options?.idKey) payload[options.idKey] = paramId(event)
  return payload
}

function write(method: 'post' | 'put', path: string, title: string, businessType: number, handle: BodyHandler, perm: Perm, options?: WriteOptions) {
  apiRouter[method](path, apiRoute(async (event) => {
    permit(event, perm)
    const body = await readJson(event)
    return audited(event, title, businessType, auditPayload(event, body, options), () => handle(event, body))
  }))
}

/** 按前缀注册一组带权限/审计包装的路由 */
export function group(prefix: string, define: (route: Group) => void) {
  const join = (path: string) => !path || path === '/' ? prefix : prefix + path

  const route: Group = {
    get(path, handle, perm) {
      apiRouter.get(join(path), apiRoute(async (event) => {
        permit(event, perm)
        return handle(event)
      }))
    },
    post(path, title, handle, perm, options) {
      write('post', join(path), title, 1, handle, perm, options)
    },
    put(path, title, handle, perm, options) {
      write('put', join(path), title, 2, handle, perm, options)
    },
    delete(path, title, idKey, handle, perm) {
      apiRouter.delete(join(path), apiRoute(async (event) => {
        permit(event, perm)
        const id = paramId(event)
        return audited(event, title, 3, { [idKey]: id }, () => handle(event, id))
      }))
    },
    open(method, path, handle) {
      apiRouter[method](join(path), apiRoute(handle))
    },
  }

  define(route)
}
