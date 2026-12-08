import type { CurrentUser } from '@@/shared/types/system'

export default defineNuxtRouteMiddleware(async (to) => {
  const currentUser = useState<CurrentUser | null>('current-user', () => null)

  try {
    const { apiGet } = useApi()
    const user = await apiGet<CurrentUser | null>('/api/auth/me')
    currentUser.value = user
    if (!user && to.path !== '/login') return navigateTo('/login')
    if (user && to.path === '/login') return navigateTo('/')
  }
  catch {
    currentUser.value = null
    if (to.path !== '/login') return navigateTo('/login')
  }
})
