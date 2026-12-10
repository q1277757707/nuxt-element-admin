import { downloadFile, listFiles, removeFile, uploadFile } from '@@/server/services/system/file'
import { apiRouter, group } from '@@/server/kernel/router'

export function registerFileRoutes() {
  group('/api/system/file', (route) => {
    route.get('/', listFiles, 'system:file:list')
    route.open('post', '/', uploadFile)
    route.delete('/:id', '文件管理', 'fileId', removeFile, 'system:file:remove')
  })
  apiRouter.get('/api/system/file/:id/raw', defineEventHandler(async (event) => {
    try {
      return await downloadFile(event, paramId(event))
    }
    catch (error) {
      rethrow(error)
    }
  }))
}
