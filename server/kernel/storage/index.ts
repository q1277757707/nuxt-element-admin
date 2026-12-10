import { local, localMissing } from '@@/server/kernel/storage/local'
import { s3, s3Missing, s3Ready } from '@@/server/kernel/storage/s3'
import type { StorageDriver, StorageName } from '@@/server/kernel/storage/types'

export type { StorageDriver, StorageName }

const drivers: Record<StorageName, StorageDriver> = {
  local,
  s3,
}

function configuredDriver(): StorageName {
  const config = (useRuntimeConfig() as { storage?: { driver?: string } }).storage
  return String(config?.driver || 'local') === 's3' ? 's3' : 'local'
}

/** 用 NUXT_STORAGE_DRIVER 切换。local 写磁盘，s3 写 MinIO / S3。 */
export const storage = {
  missing(error: unknown) {
    return localMissing(error) || s3Missing(error)
  },

  /** 当前配置选中的驱动，新文件用它。 */
  current() {
    const name = configuredDriver()
    if (name === 's3' && !s3Ready()) throw new Error('已切换到 S3，但连接信息未配全')
    return drivers[name]
  },

  /** 按文件记录的驱动读写。旧文件不会跟着新配置走。 */
  use(name?: string) {
    if (name === 's3') {
      if (!s3Ready()) throw new Error('文件在 S3 上，但连接信息未配全')
      return drivers.s3
    }
    return drivers.local
  },
}
