import type { CurrentUser } from '@@/shared/types/system'

export function useCan() {
  const currentUser = useState<CurrentUser | null>('current-user', () => null)

  function can(perm: string) {
    if (!currentUser.value) return false
    if (currentUser.value.admin) return true
    return currentUser.value.perms.includes(perm)
  }

  return { currentUser, can }
}
