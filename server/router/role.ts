import { listRoles, listRoleOptions, getRole, createRole, updateRole, saveRoleScope, removeRole } from '@@/server/services/system/role'
import { group } from '@@/server/kernel/router'
import { userFormPerms } from './user'

export function registerRoleRoutes() {
  group('/api/system/role', (route) => {
    route.get('/options', listRoleOptions, ['system:role:list', ...userFormPerms])
    route.get('/', listRoles, 'system:role:list')
    route.get('/:id', event => getRole(event, paramId(event)), 'system:role:list')
    route.post('/', '角色管理', createRole, 'system:role:add')
    route.put('/', '角色管理', updateRole, 'system:role:edit')
    route.put('/:id/scope', '数据权限', (event, body) => saveRoleScope(event, paramId(event), body), 'system:role:edit', { idKey: 'roleId' })
    route.delete('/:id', '角色管理', 'roleId', removeRole, 'system:role:remove')
  })
}