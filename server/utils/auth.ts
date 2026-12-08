import type { H3Event } from 'h3'
import { randomBytes } from 'node:crypto'
import { sql, type SqlBool } from 'kysely'
import type { CurrentUser } from '@@/shared/types/system'

export interface AuthUser extends CurrentUser {
  roles: Array<{ roleId: number, roleKey: string, dataScope: number }>
}

const COOKIE = 'auth_token'

export function readToken(event: H3Event) {
  return getCookie(event, COOKIE) || ''
}

export function toPublicUser(user: AuthUser): CurrentUser {
  return {
    userId: user.userId,
    username: user.username,
    nickname: user.nickname,
    deptId: user.deptId,
    deptName: user.deptName,
    admin: user.admin,
    perms: user.perms,
  }
}

export async function getLoginUser(event: H3Event): Promise<AuthUser | null> {
  const token = readToken(event)
  if (!token) return null

  const db = useKysely()
  const row = await db
    .selectFrom('sys_session as s')
    .innerJoin('sys_user as u', join => join
      .onRef('u.user_id', '=', 's.user_id')
      .on('u.del_flag', '=', 0)
      .on('u.status', '=', 0))
    .leftJoin('sys_dept as d', 'd.dept_id', 'u.dept_id')
    .select([
      'u.user_id',
      'u.username',
      'u.nickname',
      'u.dept_id',
      sql<string>`IFNULL(d.dept_name, '')`.as('dept_name'),
    ])
    .where('s.token', '=', token)
    .where(sql<SqlBool>`s.expire_time > NOW()`)
    .executeTakeFirst()
  if (!row) return null

  const roleRows = await db
    .selectFrom('sys_user_role as ur')
    .innerJoin('sys_role as r', join => join
      .onRef('r.role_id', '=', 'ur.role_id')
      .on('r.status', '=', 0))
    .select(['r.role_id', 'r.role_key', 'r.data_scope'])
    .where('ur.user_id', '=', row.user_id)
    .execute()
  const roles = roleRows.map(role => ({
    roleId: Number(role.role_id),
    roleKey: String(role.role_key),
    dataScope: Number(role.data_scope),
  }))
  const admin = roles.some(role => role.roleKey === 'admin')
  let perms = ['*']

  if (!admin) {
    const permRows = await db
      .selectFrom('sys_user_role as ur')
      .innerJoin('sys_role_menu as rm', 'rm.role_id', 'ur.role_id')
      .innerJoin('sys_menu as m', join => join
        .onRef('m.menu_id', '=', 'rm.menu_id')
        .on('m.status', '=', 0))
      .select('m.perms')
      .distinct()
      .where('ur.user_id', '=', row.user_id)
      .where('m.perms', '<>', '')
      .execute()
    perms = permRows.map(item => String(item.perms))
  }

  return {
    userId: Number(row.user_id),
    username: String(row.username),
    nickname: String(row.nickname),
    deptId: row.dept_id == null ? null : Number(row.dept_id),
    deptName: String(row.dept_name || ''),
    admin,
    perms,
    roles,
  }
}

export function requireUser(event: H3Event) {
  const user = event.context.authUser as AuthUser | undefined
  if (!user) apiFail(401, '未登录或登录已过期')
  return user
}

export function requirePerm(event: H3Event, perm: string | string[]) {
  const user = requireUser(event)
  const needed = typeof perm === 'string' ? [perm] : perm
  if (!user.admin && !needed.some(item => user.perms.includes(item))) apiFail(403, '没有操作权限')
  return user
}

export async function createSession(event: H3Event, userId: number) {
  const token = randomBytes(32).toString('hex')
  const db = useKysely()
  await db.deleteFrom('sys_session').where('user_id', '=', userId).where(sql<SqlBool>`expire_time < NOW()`).execute()
  await db.insertInto('sys_session').values({
    token,
    user_id: userId,
    expire_time: sql<Date>`DATE_ADD(NOW(), INTERVAL 7 DAY)`,
  }).execute()
  setCookie(event, COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  })
}

export async function clearLogin(event: H3Event) {
  const token = readToken(event)
  if (token) await useKysely().deleteFrom('sys_session').where('token', '=', token).execute()
  deleteCookie(event, COOKIE, { path: '/' })
}
