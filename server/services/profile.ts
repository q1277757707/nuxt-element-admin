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
  const nickname = asText(body.nickname)
  const email = asText(body.email)
  const phone = asText(body.phone)
  const sex = asInt(body.sex)
  const remark = asText(body.remark)

  if (!nickname) apiFail(400, '请输入昵称')
  if (nickname.length > 30) apiFail(400, '昵称过长')
  if (![0, 1, 2].includes(sex)) apiFail(400, '性别不正确')
  if (email.length > 100 || phone.length > 20 || remark.length > 500) apiFail(400, '邮箱、手机或备注过长')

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