import { dashboard } from '@@/server/services/system/dashboard'
import { group } from '@@/server/kernel/router'

export function registerDashboardRoutes() {
  group('/api/system', (route) => {
    route.get('/dashboard', dashboard)
  })
}