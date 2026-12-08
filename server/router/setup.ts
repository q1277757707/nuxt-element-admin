import { setupSchema } from '@@/server/services/setup'
import { group } from '@@/server/kernel/router'

export function registerSetupRoutes() {
  group('/api', (route) => {
    route.open('post', '/setup', setupSchema)
  })
}