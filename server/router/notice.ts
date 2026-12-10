import { createNotice, listNotices, noticeInbox, readNotice, removeNotice, updateNotice } from '@@/server/services/system/notice'
import { group } from '@@/server/kernel/router'

export function registerNoticeRoutes() {
  group('/api/system/notice', (route) => {
    route.get('/inbox', noticeInbox)
    route.get('/', listNotices, 'system:notice:list')
    route.post('/', '通知公告', createNotice, 'system:notice:add')
    route.put('/', '通知公告', updateNotice, 'system:notice:edit')
    route.open('post', '/:id/read', event => readNotice(event, paramId(event)))
    route.delete('/:id', '通知公告', 'noticeId', removeNotice, 'system:notice:remove')
  })
}
