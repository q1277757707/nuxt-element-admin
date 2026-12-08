import { listConfigs, createConfig, updateConfig, removeConfig } from '@@/server/services/system/config'
import { group } from '@@/server/kernel/router'

export function registerConfigRoutes() {
  group('/api/system/config', (route) => {
    route.get('/', listConfigs, 'system:config:list')
    route.post('/', '参数管理', createConfig, 'system:config:add')
    route.put('/', '参数管理', updateConfig, 'system:config:edit')
    route.delete('/:id', '参数管理', 'configId', removeConfig, 'system:config:remove')
  })
}