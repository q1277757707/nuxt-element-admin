import { listBizKhzl, createBizKhzl, updateBizKhzl, removeBizKhzl, exportBizKhzl } from '@@/server/services/gen/biz_khzl'
import { group } from '@@/server/kernel/router'

export function registerBizKhzlRoutes() {
  group('/api/gen/biz_khzl', (route) => {
    route.get('/export', exportBizKhzl, 'gen:biz_khzl:export')
    route.get('/', listBizKhzl, 'gen:biz_khzl:list')
    route.post('/', '客户资料', createBizKhzl, 'gen:biz_khzl:add')
    route.put('/', '客户资料', updateBizKhzl, 'gen:biz_khzl:edit')
    route.delete('/:id', '客户资料', 'id', removeBizKhzl, 'gen:biz_khzl:remove')
  })
}
