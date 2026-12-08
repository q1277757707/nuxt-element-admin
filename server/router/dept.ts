import { listDepts, saveDept, removeDept } from '@@/server/services/system/dept'
import { group } from '@@/server/kernel/router'

export function registerDeptRoutes() {
  group('/api/system/dept', (route) => {
    route.get('/', listDepts, 'system:dept:list')
    route.post('/', '部门管理', (event, body) => saveDept(event, body, true), 'system:dept:add')
    route.put('/', '部门管理', (event, body) => saveDept(event, body, false), 'system:dept:edit')
    route.delete('/:id', '部门管理', 'deptId', removeDept, 'system:dept:remove')
  })
}