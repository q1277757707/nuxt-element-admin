import { listUsers, getUser, createUser, updateUser, resetPassword, removeUser, exportUsers, importUsers } from '@@/server/services/system/user'
import { group } from '@@/server/kernel/router'

/** 用户表单下拉等接口也允许这些权限访问 */
export const userFormPerms = ['system:user:list', 'system:user:add', 'system:user:edit']

export function registerUserRoutes() {
  group('/api/system/user', (route) => {
    route.get('/export', exportUsers, 'system:user:export')
    route.post('/import', '导入用户', importUsers, 'system:user:import')
    route.get('/', listUsers, 'system:user:list')
    route.get('/:id', event => getUser(event, paramId(event)), 'system:user:list')
    route.post('/', '用户管理', createUser, 'system:user:add', { secret: true })
    route.put('/', '用户管理', updateUser, 'system:user:edit', { secret: true })
    route.put('/:id/password', '重置密码', (event, body) => resetPassword(event, paramId(event), body), 'system:user:resetPwd', { secret: true, idKey: 'userId' })
    route.delete('/:id', '用户管理', 'userId', removeUser, 'system:user:remove')
  })
}