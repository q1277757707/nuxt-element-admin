import { createClient, createCluster } from 'redis'

type RedisMode = 'single' | 'cluster'

type RedisSettings = {
  mode: RedisMode
  url: string
  nodes: string[]
  password: string
}

type RedisCommands = {
  connect: () => Promise<unknown>
  quit: () => Promise<unknown>
  on: (event: 'error', listener: (error: Error) => void) => unknown
  get: (key: string) => Promise<string | null>
  set: (key: string, value: string, options?: { EX: number }) => Promise<unknown>
  del: (key: string | string[]) => Promise<number>
  expire: (key: string, seconds: number) => Promise<number | boolean>
  incr: (key: string) => Promise<number>
  ping: () => Promise<string>
}

export type RedisHandle = {
  mode: RedisMode
  get: (key: string) => Promise<string | null>
  set: (key: string, value: string, seconds?: number) => Promise<void>
  del: (...keys: string[]) => Promise<number>
  expire: (key: string, seconds: number) => Promise<boolean>
  incr: (key: string) => Promise<number>
  ping: () => Promise<string>
}

const slot = globalThis as typeof globalThis & {
  redisClient?: RedisCommands
  redisKey?: string
  redisPending?: Promise<RedisCommands>
}

function redisSettings(): RedisSettings {
  const config = (useRuntimeConfig() as { redis?: { mode?: string, url?: string, nodes?: string, password?: string } }).redis || {}
  const mode = String(config.mode || 'single')
  return {
    mode: mode === 'cluster' ? 'cluster' : 'single',
    url: String(config.url || '').trim(),
    nodes: String(config.nodes || '').split(/[\s,]+/).map(item => item.trim()).filter(Boolean),
    password: String(config.password || ''),
  }
}

function ready(settings: RedisSettings) {
  if (settings.mode === 'cluster') return settings.nodes.length > 0
  return Boolean(settings.url)
}

/** 单机要有 URL，集群要有节点。都没配时不连接。 */
export function redisEnabled() {
  return ready(redisSettings())
}

function cacheKey(settings: RedisSettings) {
  return `${settings.mode}|${settings.url}|${settings.nodes.join(',')}|${settings.password}`
}

function openClient(settings: RedisSettings) {
  if (settings.mode === 'cluster') {
    return createCluster({
      rootNodes: settings.nodes.map(url => ({ url })),
      defaults: settings.password ? { password: settings.password } : undefined,
    }) as unknown as RedisCommands
  }
  return createClient({
    url: settings.url,
    password: settings.password || undefined,
  }) as unknown as RedisCommands
}

async function connect(settings: RedisSettings) {
  const key = cacheKey(settings)
  if (slot.redisClient && slot.redisKey === key) return slot.redisClient
  if (slot.redisPending && slot.redisKey === key) return slot.redisPending
  if (slot.redisClient) {
    const previous = slot.redisClient
    slot.redisClient = undefined
    void previous.quit().catch(() => undefined)
  }
  slot.redisKey = key
  const client = openClient(settings)
  client.on('error', (error) => {
    console.error('[redis]', error)
  })
  slot.redisPending = client.connect().then(() => {
    slot.redisClient = client
    slot.redisPending = undefined
    return client
  }).catch((error: unknown) => {
    slot.redisPending = undefined
    slot.redisKey = ''
    throw error
  })
  return slot.redisPending
}

function handle(mode: RedisMode, client: RedisCommands): RedisHandle {
  return {
    mode,
    get: key => client.get(key),
    async set(key, value, seconds) {
      if (seconds && seconds > 0) await client.set(key, value, { EX: Math.floor(seconds) })
      else await client.set(key, value)
    },
    async del(...keys) {
      if (!keys.length) return 0
      return Number(await client.del(keys))
    },
    async expire(key, seconds) {
      return Boolean(await client.expire(key, Math.floor(seconds)))
    },
    incr: key => client.incr(key),
    ping: () => client.ping(),
  }
}

/** 返回已连接的 Redis。单机和集群调用方式相同。 */
export async function useRedis() {
  const settings = redisSettings()
  if (!ready(settings)) throw new Error('未配置 Redis')
  const client = await connect(settings)
  return handle(settings.mode, client)
}
