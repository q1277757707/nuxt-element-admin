export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname
  const needsAuth = path.startsWith('/api/system') || path.startsWith('/api/monitor') || path.startsWith('/api/tool') || path.startsWith('/api/gen') || path === '/api/auth/menus'
  if (!needsAuth) return

  try {
    const user = await getLoginUser(event)
    if (!user) apiFail(401, '未登录或登录已过期')
    event.context.authUser = user
  }
  catch (error) {
    rethrow(error)
  }
})
