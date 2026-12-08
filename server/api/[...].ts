import { registerAllApiRoutes } from '@@/server/router'

const apiRouter = registerAllApiRoutes()

export default defineEventHandler(event => apiRouter.handler(event))