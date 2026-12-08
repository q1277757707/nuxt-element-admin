import { login, logout, currentUser, currentMenus } from '@@/server/services/auth'
import { changePassword, getProfile, updateProfile } from '@@/server/services/profile'
import { group } from '@@/server/kernel/router'

export function registerAuthRoutes() {
  group('/api/auth', (route) => {
    route.get('/me', currentUser)
    route.get('/menus', currentMenus)
    route.get('/profile', getProfile)
    route.open('put', '/profile', updateProfile)
    route.open('put', '/password', changePassword)
    route.open('post', '/login', login)
    route.open('post', '/logout', logout)
  })
}