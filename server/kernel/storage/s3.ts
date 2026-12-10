import { Readable } from 'node:stream'
import { CreateBucketCommand, DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import type { StorageDriver } from '@@/server/kernel/storage/types'

type S3Settings = {
  endpoint: string
  region: string
  bucket: string
  accessKey: string
  secretKey: string
}

const cached = globalThis as unknown as {
  s3Client?: S3Client
  s3Key?: string
  s3Bucket?: string
}

function settings(): S3Settings {
  const config = (useRuntimeConfig() as { s3?: Partial<S3Settings> }).s3 || {}
  return {
    endpoint: String(config.endpoint || '').replace(/\/$/, ''),
    region: String(config.region || 'us-east-1'),
    bucket: String(config.bucket || ''),
    accessKey: String(config.accessKey || ''),
    secretKey: String(config.secretKey || ''),
  }
}

export function s3Missing(error: unknown) {
  if (!error || typeof error !== 'object') return false
  const current = error as { name?: string, $metadata?: { httpStatusCode?: number } }
  return current.name === 'NoSuchKey'
    || current.name === 'NotFound'
    || current.$metadata?.httpStatusCode === 404
}

function ready() {
  const current = settings()
  return Boolean(current.endpoint && current.bucket && current.accessKey && current.secretKey)
}

function client(current: S3Settings) {
  const key = `${current.endpoint}|${current.region}|${current.accessKey}`
  if (!cached.s3Client || cached.s3Key !== key) {
    cached.s3Client = new S3Client({
      region: current.region,
      endpoint: current.endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: current.accessKey,
        secretAccessKey: current.secretKey,
      },
    })
    cached.s3Key = key
    cached.s3Bucket = ''
  }
  return cached.s3Client
}

async function ensureBucket(s3: S3Client, bucket: string) {
  if (cached.s3Bucket === bucket) return
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }))
  }
  catch (error) {
    if (!s3Missing(error)) throw error
    await s3.send(new CreateBucketCommand({ Bucket: bucket }))
  }
  cached.s3Bucket = bucket
}

function requireSettings() {
  const current = settings()
  if (!ready()) throw new Error('已切换到 S3，但连接信息未配全')
  return current
}

/** MinIO / S3。连接信息由 runtimeConfig.s3 读取。 */
export const s3: StorageDriver = {
  name: 's3',

  async put(key, body, mime) {
    const current = requireSettings()
    const clientForBucket = client(current)
    await ensureBucket(clientForBucket, current.bucket)
    await clientForBucket.send(new PutObjectCommand({
      Bucket: current.bucket,
      Key: key,
      Body: body,
      ContentType: mime || 'application/octet-stream',
    }))
  },

  async open(key) {
    const current = requireSettings()
    const result = await client(current).send(new GetObjectCommand({ Bucket: current.bucket, Key: key }))
    if (!(result.Body instanceof Readable)) throw new Error('对象存储没有返回文件内容')
    return result.Body
  },

  async remove(key) {
    const current = requireSettings()
    await client(current).send(new DeleteObjectCommand({ Bucket: current.bucket, Key: key }))
  },
}

export function s3Ready() {
  return ready()
}
