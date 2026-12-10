import type { H3Event } from 'h3'
import { randomBytes } from 'node:crypto'
import { extname } from 'node:path'
import { sendStream, setHeader } from 'h3'
import { storage, type StorageDriver } from '@@/server/kernel/storage'

const maxSize = 5 * 1024 * 1024

function storageName() {
  try {
    return storage.current().name
  }
  catch (error) {
    apiFail(500, error instanceof Error ? error.message : '存储驱动不可用')
  }
}

function safeExt(name: string) {
  const ext = extname(name).toLowerCase()
  return /^\.[a-z0-9]{1,8}$/.test(ext) ? ext : ''
}

export async function listFiles(event: H3Event) {
  requireUser(event)
  const { page, pageSize, offset } = pageParams(event)
  const db = useKysely()
  const totalRow = await db.selectFrom('sys_file').select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await db.selectFrom('sys_file')
    .select(['file_id', 'file_name', 'mime', 'size', 'user_id', formatTime('create_time').as('create_time')])
    .orderBy('file_id', 'desc')
    .limit(pageSize)
    .offset(offset)
    .execute()
  return {
    rows: rows.map(row => ({
      fileId: Number(row.file_id),
      fileName: String(row.file_name),
      mime: String(row.mime),
      size: Number(row.size),
      userId: Number(row.user_id),
      createTime: String(row.create_time || ''),
    })),
    total: Number(totalRow.total || 0),
    page,
    pageSize,
    storage: storageName(),
  }
}

export async function uploadFile(event: H3Event) {
  const user = requirePerm(event, 'system:file:list')
  const parts = await readMultipartFormData(event)
  const file = parts?.find(part => part.name === 'file' && part.filename)
  if (!file?.data?.length) apiFail(400, '请选择文件')
  if (file.data.length > maxSize) apiFail(400, '文件不能超过 5MB')
  const original = String(file.filename || 'file').replace(/[^\w.\-\u4e00-\u9fa5]/g, '_')
  const form = check({ fileName: original }, { fileName: { label: '文件名', required: true, max: 200 } })
  const stored = `${Date.now().toString(36)}${randomBytes(6).toString('hex')}${safeExt(original)}`
  const mime = String(file.type || 'application/octet-stream').slice(0, 100)
  let driver: StorageDriver
  try {
    driver = storage.current()
    await driver.put(stored, file.data, mime)
  }
  catch (error) {
    console.error('[storage]', error)
    apiFail(500, error instanceof Error ? error.message : '文件写入失败')
  }
  try {
    const result = await useKysely().insertInto('sys_file').values({
      file_name: form.fileName,
      stored_name: stored,
      storage: driver.name,
      mime,
      size: file.data.length,
      user_id: user.userId,
    }).executeTakeFirstOrThrow()
    return { fileId: insertId(result) }
  }
  catch (error) {
    await driver.remove(stored).catch(() => undefined)
    throw error
  }
}

export async function removeFile(event: H3Event, fileId: number) {
  requirePerm(event, 'system:file:remove')
  if (!fileId) apiFail(400, '缺少文件')
  const row = await useKysely().selectFrom('sys_file').select(['file_id', 'stored_name', 'storage']).where('file_id', '=', fileId).executeTakeFirst()
  if (!row) apiFail(404, '文件不存在')
  try {
    await storage.use(String(row.storage || 'local')).remove(String(row.stored_name))
  }
  catch (error) {
    console.error('[storage]', error)
  }
  await useKysely().deleteFrom('sys_file').where('file_id', '=', fileId).execute()
  return { ok: true }
}

export async function downloadFile(event: H3Event, fileId: number) {
  const user = await getLoginUser(event)
  if (!user) apiFail(401, '未登录或登录已过期')
  if (!user.admin && !user.perms.includes('system:file:list')) apiFail(403, '没有操作权限')
  const row = await useKysely().selectFrom('sys_file').select(['file_name', 'stored_name', 'storage', 'mime']).where('file_id', '=', fileId).executeTakeFirst()
  if (!row) apiFail(404, '文件不存在')
  const stored = String(row.stored_name)
  if (!/^[\w.-]+$/.test(stored)) apiFail(400, '文件名无效')
  try {
    const stream = await storage.use(String(row.storage || 'local')).open(stored)
    setHeader(event, 'Content-Type', String(row.mime || 'application/octet-stream'))
    setHeader(event, 'Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(String(row.file_name))}`)
    return sendStream(event, stream)
  }
  catch (error) {
    if (storage.missing(error)) apiFail(404, '文件不存在')
    console.error('[storage]', error)
    apiFail(500, error instanceof Error ? error.message : '文件读取失败')
  }
}
