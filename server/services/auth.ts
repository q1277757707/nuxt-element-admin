import type { H3Event } from 'h3'
import { sql, type SqlBool } from 'kysely'
import { rowsToTree } from '@@/shared/utils/tree'

export async function login(event: H3Event) {
  const body = await readJson(event)
  const username = asText(body.username)
  const password = asText(body.password)
  if (!username || !password) apiFail(400, '请输入用户名和密码')

  const db = useKysely()
  const user = await db.selectFrom('sys_user')
    .select(['user_id', 'password', 'status', 'del_flag'])
    .where('username', '=', username)
    .executeTakeFirst()
  if (!user || user.del_flag === 1 || !verifyPassword(password, user.password)) {
    await writeLoginLog(event, username, 1, '用户名或密码错误')
    apiFail(400, '用户名或密码错误')
  }
  if (user.status === 1) {
    await writeLoginLog(event, username, 1, '用户已停用')
    apiFail(400, '用户已停用')
  }

  await createSession(event, Number(user.user_id))
  await db.updateTable('sys_user').set({
    login_ip: clientIp(event),
    login_time: sql<Date>`NOW()`,
  }).where('user_id', '=', user.user_id).execute()
  await writeLoginLog(event, username, 0, '登录成功')
  return { ok: true }
}

export async function logout(event: H3Event) {
  await clearLogin(event)
  return { ok: true }
}

export async function currentUser(event: H3Event) {
  const user = await getLoginUser(event)
  return user ? toPublicUser(user) : null
}

export async function currentMenus(event: H3Event) {
  const user = requireUser(event)
  const rows = await useKysely()
    .selectFrom('sys_menu')
    .select(['menu_id', 'parent_id', 'menu_name', 'path', 'menu_type', 'order_num'])
    .where('menu_type', 'in', ['M', 'C'])
    .where('status', '=', 0)
    .where('visible', '=', 1)
    .where(user.admin
      ? sql<SqlBool>`1 = 1`
      : sql<SqlBool>`menu_id IN (
          SELECT rm.menu_id
          FROM sys_user_role ur
          JOIN sys_role_menu rm ON rm.role_id = ur.role_id
          WHERE ur.user_id = ${user.userId}
        )`)
    .orderBy('order_num')
    .orderBy('menu_id')
    .execute()
  const tree = rowsToTree(rows, 'menu_id', 'parent_id', 'menu_name')

  const groups = tree
    .map(node => ({
      menuId: node.id,
      menuName: node.label,
      path: String(node.raw.path || ''),
      children: node.children
        .filter(child => String(child.raw.menu_type) === 'C')
        .map(child => ({
          menuId: child.id,
          menuName: child.label,
          path: String(child.raw.path || ''),
        })),
    }))
    .filter(node => node.children.length || node.path)

  // 个人资料走顶栏入口，不参与左侧业务导航
  return groups
    .filter(group => group.menuId !== 34 && group.path !== '/account')
    .map(group => ({
      ...group,
      children: group.children.filter(item => item.path !== '/profile'),
    }))
    .filter(group => group.children.length || group.path)
    .sort((a, b) => a.menuId - b.menuId)
}
