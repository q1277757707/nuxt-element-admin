import { listMenus, createMenu, updateMenu, removeMenu } from '@@/server/services/system/menu'
import { group } from '@@/server/kernel/router'

export function registerMenuRoutes() {
  group('/api/system/menu', (route) => {
    route.get('/', listMenus, 'system:menu:list')
    route.post('/', '菜单管理', createMenu, 'system:menu:add')
    route.put('/', '菜单管理', updateMenu, 'system:menu:edit')
    route.delete('/:id', '菜单管理', 'menuId', removeMenu, 'system:menu:remove')
  })
}