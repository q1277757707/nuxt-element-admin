import { listOperLogs } from '@@/server/services/monitor/oper-log'
import { listLoginLogs } from '@@/server/services/monitor/login-log'
import { group } from '@@/server/kernel/router'

export function registerMonitorRoutes() {
  group('/api/monitor', (route) => {
    route.get('/oper-log', listOperLogs, 'monitor:operlog:list')
    route.get('/login-log', listLoginLogs, 'monitor:logininfor:list')
  })
}