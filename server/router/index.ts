import { apiRouter } from '@@/server/kernel/router'
import { registerAuthRoutes } from './auth'
import { registerSetupRoutes } from './setup'
import { registerDashboardRoutes } from './dashboard'
import { registerUserRoutes } from './user'
import { registerDeptRoutes } from './dept'
import { registerPostRoutes } from './post'
import { registerMenuRoutes } from './menu'
import { registerRoleRoutes } from './role'
import { registerDictRoutes } from './dict'
import { registerConfigRoutes } from './config'
import { registerMonitorRoutes } from './monitor'
import { registerFileRoutes } from './file'
import { registerNoticeRoutes } from './notice'
import { registerToolRoutes } from './tool'
import { registerGeneratedRoutes } from './gen'

let registered = false

export function registerAllApiRoutes() {
  if (registered) return apiRouter
  registered = true
  registerAuthRoutes()
  registerSetupRoutes()
  registerDashboardRoutes()
  registerUserRoutes()
  registerDeptRoutes()
  registerPostRoutes()
  registerMenuRoutes()
  registerRoleRoutes()
  registerDictRoutes()
  registerConfigRoutes()
  registerMonitorRoutes()
  registerFileRoutes()
  registerNoticeRoutes()
  registerToolRoutes()
  registerGeneratedRoutes()
  return apiRouter
}

export { apiRouter }