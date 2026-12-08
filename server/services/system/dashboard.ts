import type { H3Event } from 'h3'
import { sql, type SqlBool } from 'kysely'

export async function dashboard(event: H3Event) {
  const user = requireUser(event)
  const db = useKysely()
  const canOper = user.admin || user.perms.includes('monitor:operlog:list')
  const canLogin = user.admin || user.perms.includes('monitor:logininfor:list')

  const [userRow, deptRow, roleCount, operRow, loginRow, operations, logins] = await Promise.all([
    db.selectFrom('sys_user as u')
      .leftJoin('sys_dept as d', 'd.dept_id', 'u.dept_id')
      .select(eb => eb.fn.countAll<number>().as('total'))
      .where('u.del_flag', '=', 0)
      .where(dataScope(user))
      .executeTakeFirstOrThrow(),
    db.selectFrom('sys_dept as d')
      .select(eb => eb.fn.countAll<number>().as('total'))
      .where('d.del_flag', '=', 0)
      .where(deptScope(user))
      .executeTakeFirstOrThrow(),
    user.admin
      ? db.selectFrom('sys_role').select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow().then(row => Number(row.total || 0))
      : Promise.resolve(user.roles.length),
    canOper
      ? db.selectFrom('sys_oper_log').select(eb => eb.fn.countAll<number>().as('total')).where('status', '=', 1).where(sql<SqlBool>`oper_time >= CURDATE()`).executeTakeFirstOrThrow()
      : Promise.resolve({ total: 0 }),
    canLogin
      ? db.selectFrom('sys_logininfor').select(eb => eb.fn.countAll<number>().as('total')).where('status', '=', 1).where(sql<SqlBool>`login_time >= CURDATE()`).executeTakeFirstOrThrow()
      : Promise.resolve({ total: 0 }),
    canOper
      ? db.selectFrom('sys_oper_log').select([
          'oper_id',
          'title',
          'oper_name',
          'status',
          'error_msg',
          formatTime('oper_time').as('oper_time'),
        ]).orderBy('oper_id', 'desc').limit(6).execute()
      : Promise.resolve([]),
    canLogin
      ? db.selectFrom('sys_logininfor').select([
          'info_id',
          'username',
          'status',
          'msg',
          formatTime('login_time').as('login_time'),
        ]).orderBy('info_id', 'desc').limit(6).execute()
      : Promise.resolve([]),
  ])

  return {
    userCount: Number(userRow.total || 0),
    deptCount: Number(deptRow.total || 0),
    roleCount,
    operErrorCount: Number(operRow.total || 0),
    loginFailCount: Number(loginRow.total || 0),
    operations: operations.map(row => ({
      operId: Number(row.oper_id),
      title: String(row.title),
      operName: String(row.oper_name),
      status: Number(row.status),
      errorMsg: String(row.error_msg || ''),
      operTime: String(row.oper_time || ''),
    })),
    logins: logins.map(row => ({
      infoId: Number(row.info_id),
      username: String(row.username),
      status: Number(row.status),
      msg: String(row.msg),
      loginTime: String(row.login_time || ''),
    })),
  }
}
