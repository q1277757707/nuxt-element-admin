import {
  listDictTypes,
  createDictType,
  updateDictType,
  removeDictType,
  listDictData,
  createDictData,
  updateDictData,
  removeDictData,
} from '@@/server/services/system/dict'
import { group } from '@@/server/kernel/router'

export function registerDictRoutes() {
  group('/api/system/dict/type', (route) => {
    route.get('/', listDictTypes, 'system:dict:list')
    route.post('/', '字典管理', createDictType, 'system:dict:add')
    route.put('/', '字典管理', updateDictType, 'system:dict:edit')
    route.delete('/:id', '字典管理', 'dictId', removeDictType, 'system:dict:remove')
  })

  group('/api/system/dict/data', (route) => {
    route.get('/', listDictData)
    route.post('/', '字典数据', createDictData, 'system:dict:add')
    route.put('/', '字典数据', updateDictData, 'system:dict:edit')
    route.delete('/:id', '字典数据', 'dictCode', removeDictData, 'system:dict:remove')
  })
}