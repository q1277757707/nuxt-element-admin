import { listOperLogs } from '@@/server/services/monitor/oper-log'
import { listLoginLogs } from '@@/server/services/monitor/login-log'
import { forceLogout, listOnline } from '@@/server/services/monitor/online'
import { createSchedule, listJobs, listSchedules, removeSchedule, retryJobRoute, runSchedule, updateSchedule } from '@@/server/services/monitor/schedule'
import { group } from '@@/server/kernel/router'

export function registerMonitorRoutes() {
  group('/api/monitor', (route) => {
    route.get('/oper-log', listOperLogs, 'monitor:operlog:list')
    route.get('/login-log', listLoginLogs, 'monitor:logininfor:list')
    route.get('/online', listOnline, 'monitor:online:list')
    route.post('/online/kick', '强制下线', forceLogout, 'monitor:online:forceLogout')
    route.get('/schedule', listSchedules, 'monitor:schedule:list')
    route.post('/schedule', '新增定时任务', createSchedule, 'monitor:schedule:run')
    route.put('/schedule', '定时任务', updateSchedule, 'monitor:schedule:run')
    route.delete('/schedule/:id', '删除定时任务', 'id', removeSchedule, 'monitor:schedule:run')
    route.post('/schedule/run', '执行到期任务', event => runSchedule(event, 0), 'monitor:schedule:run')
    route.post('/schedule/:id/run', '执行定时任务', event => runSchedule(event, paramId(event)), 'monitor:schedule:run')
    route.get('/job', listJobs, 'monitor:job:list')
    route.post('/job/:id/retry', '重试任务', event => retryJobRoute(event, paramId(event)), 'monitor:job:list')
  })
}