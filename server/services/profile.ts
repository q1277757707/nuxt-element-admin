import type { H3Event } from 'h3'
import { sql } from 'kysely'

export async function getProfile(event: H3Event) {
  const auth = await getLoginUser(event)
  if (!auth) apiFail(401, '未登录或登录已过期')

  const row = await useKysely()
    .selectFrom('sys_user as u')
    .leftJoin('sys_dept as d', 'd.dept_id', 'u.dept_id')
    .select([
      'u.user_id',
      'u.username',
      'u.nickname',
      'u.email',
      'u.phone',
      'u.sex',
      'u.remark',
      sql<string>`IFNULL(d.dept_name, '')`.as('dept_name'),
      formatTime('u.create_time').as('create_time'),
    ])
    .where('u.user_id', '=', auth.userId)
    .where('u.del_flag', '=', 0)
    .executeTakeFirst()
  if (!row) apiFail(404, '用户不存在')

  return {
    userId: Number(row.user_id),
    username: String(row.username),
    nickname: String(row.nickname),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    sex: Number(row.sex),
    remark: String(row.remark || ''),
    deptName: String(row.dept_name || ''),
    createTime: String(row.create_time || ''),
  }
}

export async function updateProfile(event: H3Event) {
  const auth = await getLoginUser(event)
  if (!auth) apiFail(401, '未登录或登录已过期')

  const body = await readJson(event)
  const form = check(body, {
    nickname: { label: '昵称', required: true, max: 30 },
    email: { label: '邮箱', max: 100 },
    phone: { label: '手机', max: 20 },
    sex: { label: '性别', type: 'int', oneOf: [0, 1, 2] },
    remark: { label: '备注', max: 500 },
  })
  const { nickname, email, phone, sex, remark } = form

  await useKysely()
    .updateTable('sys_user')
    .set({
      nickname,
      email,
      phone,
      sex,
      remark,
    })
    .where('user_id', '=', auth.userId)
    .where('del_flag', '=', 0)
    .execute()

  return { ok: true }
}

export async function changePassword(event: H3Event) {
  const auth = await getLoginUser(event)
  if (!auth) apiFail(401, '未登录或登录已过期')

  const body = await readJson(event)
  const oldPassword = asText(body.oldPassword)
  const newPassword = asText(body.newPassword)
  if (!oldPassword || !newPassword) apiFail(400, '请填写原密码和新密码')
  if (newPassword.length < 6) apiFail(400, '新密码至少 6 位')

  const db = useKysely()
  const row = await db.selectFrom('sys_user').select('password').where('user_id', '=', auth.userId).where('del_flag', '=', 0).executeTakeFirst()
  if (!row || !verifyPassword(oldPassword, row.password)) apiFail(400, '原密码不正确')

  await db.updateTable('sys_user').set({ password: hashPassword(newPassword) }).where('user_id', '=', auth.userId).execute()
  return { ok: true }
}