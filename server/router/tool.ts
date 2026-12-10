import { buildGen, checkGen, genState } from '@@/server/services/tool/generator'
import { group } from '@@/server/kernel/router'

export function registerToolRoutes() {
  group('/api/tool', (route) => {
    route.get('/gen/state', genState, 'tool:gen:list')
    route.post('/gen/check', '校验生成', checkGen, 'tool:gen:list')
    route.post('/gen/build', '代码生成', buildGen, 'tool:gen:build')
  })
}
