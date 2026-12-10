import type { Readable } from 'node:stream'

export type StorageName = 'local' | 's3'

export type StorageDriver = {
  name: StorageName
  put: (key: string, body: Buffer, mime: string) => Promise<void>
  open: (key: string) => Promise<Readable>
  remove: (key: string) => Promise<void>
}
