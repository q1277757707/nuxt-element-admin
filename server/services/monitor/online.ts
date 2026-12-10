import type { H3Event } from 'h3'
import { sql } from 'kysely'

export async function listOnline(event: H3Event) {
  requirePerm(event, 'monitor:online:list')
  const rows = await sql<{
    token: string
    user_id: number
    username: string
    nickname: string
    login_ip: string
    login_time: string
    expire_time: string
  }>`
    SELECT s.token, s.user_id, u.username, u.nickname, u.login_ip,
      IFNULL(DATE_FORMAT(u.login_time, '%Y-%m-%d %H:%i:%s'), '') AS login_time,
      DATE_FORMAT(s.expire_time, '%Y-%m-%d %H:%i:%s') AS expire_time
    FROM sys_session s
    JOIN sys_user u ON u.user_id = s.user_id
    WHERE s.expire_time > NOW() AND u.del_flag = 0
    ORDER BY u.login_time DESC
  `.execute(useKysely())
  return {
    rows: rows.rows.map(row => ({
      token: String(row.token),
      userId: Number(row.user_id),
      username: String(row.username),
      nickname: String(row.nickname),
      loginIp: String(row.login_ip || ''),
      loginTime: String(row.login_time || ''),
      expireTime: String(row.expire_time || ''),
    })),
  }
}

export async function forceLogout(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'monitor:online:forceLogout')
  const form = check(body, { token: { label: '会话', required: true, max: 64, pattern: /^[a-f0-9]{64}$/, message: '会话无效' } })
  await useKysely().deleteFrom('sys_session').where('token', '=', form.token).execute()
  return { ok: true }
}
