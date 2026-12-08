import { sql, type Expression, type SqlBool } from 'kysely'
import type { AuthUser } from './auth'

function col(name: string) {
  return sql.ref(name)
}

export function dataScope(user: AuthUser, userAlias = 'u', deptAlias = 'd'): Expression<SqlBool> {
  if (user.admin || user.roles.some(role => role.dataScope === 1)) return sql<SqlBool>`1 = 1`

  const parts: Expression<SqlBool>[] = []
  for (const role of user.roles) {
    if (role.dataScope === 2) {
      parts.push(sql<SqlBool>`${col(`${userAlias}.dept_id`)} IN (SELECT dept_id FROM sys_role_dept WHERE role_id = ${role.roleId})`)
    }
    else if (role.dataScope === 3 && user.deptId) {
      parts.push(sql<SqlBool>`${col(`${userAlias}.dept_id`)} = ${user.deptId}`)
    }
    else if (role.dataScope === 4 && user.deptId) {
      parts.push(sql<SqlBool>`(${col(`${userAlias}.dept_id`)} = ${user.deptId} OR FIND_IN_SET(${user.deptId}, ${col(`${deptAlias}.ancestors`)}))`)
    }
    else if (role.dataScope === 5) {
      parts.push(sql<SqlBool>`${col(`${userAlias}.user_id`)} = ${user.userId}`)
    }
  }

  if (!parts.length) return sql<SqlBool>`1 = 0`
  return sql<SqlBool>`(${sql.join(parts, sql` OR `)})`
}

export function deptScope(user: AuthUser, alias = 'd'): Expression<SqlBool> {
  if (user.admin || user.roles.some(role => role.dataScope === 1)) return sql<SqlBool>`1 = 1`

  const parts: Expression<SqlBool>[] = []
  for (const role of user.roles) {
    if ((role.dataScope === 3 || role.dataScope === 5) && user.deptId) {
      parts.push(sql<SqlBool>`${col(`${alias}.dept_id`)} = ${user.deptId}`)
    }
    else if (role.dataScope === 4 && user.deptId) {
      parts.push(sql<SqlBool>`(${col(`${alias}.dept_id`)} = ${user.deptId} OR FIND_IN_SET(${user.deptId}, ${col(`${alias}.ancestors`)}))`)
    }
    else if (role.dataScope === 2) {
      parts.push(sql<SqlBool>`${col(`${alias}.dept_id`)} IN (SELECT dept_id FROM sys_role_dept WHERE role_id = ${role.roleId})`)
    }
  }

  if (!parts.length) return sql<SqlBool>`1 = 0`
  return sql<SqlBool>`(${sql.join(parts, sql` OR `)})`
}

export async function assertUserScope(user: AuthUser, userId: number) {
  if (userId === 1 && !user.admin) apiFail(403, '不能操作系统管理员')
  const row = await useKysely()
    .selectFrom('sys_user as u')
    .leftJoin('sys_dept as d', 'd.dept_id', 'u.dept_id')
    .select('u.user_id')
    .where('u.user_id', '=', userId)
    .where('u.del_flag', '=', 0)
    .where(dataScope(user))
    .executeTakeFirst()
  if (!row) apiFail(403, '没有该用户的数据权限')
}

export async function assertDeptScope(user: AuthUser, deptId: number) {
  if (!deptId) apiFail(400, '请选择部门')
  const row = await useKysely()
    .selectFrom('sys_dept as d')
    .select('d.dept_id')
    .where('d.dept_id', '=', deptId)
    .where('d.del_flag', '=', 0)
    .where(deptScope(user))
    .executeTakeFirst()
  if (!row) apiFail(403, '没有该部门的数据权限')
}
