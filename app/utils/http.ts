import { ElMessage, ElMessageBox } from 'element-plus'

export function notifyError(error: unknown) {
  ElMessage.error(errorText(error))
}

export async function confirmAction(message: string) {
  try {
    await ElMessageBox.confirm(message, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    })
    return true
  }

  catch {
    return false
  }
}

export function errorText(value: unknown) {
  if (!value || typeof value !== 'object') return '请求失败'
  const current = value as {
    data?: { message?: string, msg?: string, data?: { message?: string } }
    statusMessage?: string
    message?: string
  }
  return current.data?.msg
    || current.data?.data?.message
    || current.data?.message
    || current.statusMessage
    || current.message
    || '请求失败'
}
