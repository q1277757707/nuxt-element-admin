import { createReadStream } from 'node:fs'
import { access, mkdir, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { StorageDriver } from '@@/server/kernel/storage/types'

const root = resolve(process.cwd(), 'storage/uploads')

export function localMissing(error: unknown) {
  if (!error || typeof error !== 'object') return false
  return (error as { code?: string }).code === 'ENOENT'
}

/** 本地磁盘。文件写在 storage/uploads。 */
export const local: StorageDriver = {
  name: 'local',

  async put(key, body) {
    await mkdir(root, { recursive: true })
    await writeFile(join(root, key), body)
  },

  async open(key) {
    const path = join(root, key)
    await access(path)
    return createReadStream(path)
  },

  async remove(key) {
    await unlink(join(root, key)).catch(() => undefined)
  },
}
