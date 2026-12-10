import type { H3Event } from 'h3'
import { sql, type SqlBool, type Transaction } from 'kysely'
import type { Database } from '@@/server/utils/database'

const postNames = sql<string>`IFNULL((
  SELECT GROUP_CONCAT(p.post_name ORDER BY p.post_sort SEPARATOR '、')
  FROM sys_user_post up
  JOIN sys_post p ON p.post_id = up.post_id
  WHERE up.user_id = u.user_id
), '')`

const roleNames = sql<string>`IFNULL((
  SELECT GROUP_CONCAT(r.role_name ORDER BY r.role_sort SEPARATOR '、')
  FROM sys_user_role ur
  JOIN sys_role r ON r.role_id = ur.role_id
  WHERE ur.user_id = u.user_id
), '')`

interface UserRecord {
  user_id: number
  dept_id: number | null
  dept_name: string
  username: string
  nickname: string
  email: string
  phone: string
  sex: number
  status: number
  remark: string
  create_time: string
  post_names: string
  role_names: string
}

function mapUser(row: UserRecord) {
  return {
    userId: Number(row.user_id),
    deptId: row.dept_id == null ? null : Number(row.dept_id),
    deptName: String(row.dept_name || ''),
    username: String(row.username),
    nickname: String(row.nickname),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    sex: Number(row.sex),
    status: Number(row.status),
    remark: String(row.remark || ''),
    createTime: String(row.create_time || ''),
    postNames: String(row.post_names || ''),
    roleNames: String(row.role_names || ''),
  }
}

function userQuery() {
  return useKysely()
    .selectFrom('sys_user as u')
    .leftJoin('sys_dept as d', 'd.dept_id', 'u.dept_id')
    .select([
      'u.user_id',
      'u.dept_id',
      sql<string>`IFNULL(d.dept_name, '')`.as('dept_name'),
      'u.username',
      'u.nickname',
      'u.email',
      'u.phone',
      'u.sex',
      'u.status',
      'u.remark',
      formatTime('u.create_time').as('create_time'),
      postNames.as('post_names'),
      roleNames.as('role_names'),
    ])
}

async function replaceLinks(trx: Transaction<Database>, userId: number, roleIds: number[], postIds: number[]) {
  await trx.deleteFrom('sys_user_role').where('user_id', '=', userId).execute()
  await trx.deleteFrom('sys_user_post').where('user_id', '=', userId).execute()
  if (roleIds.length) {
    await trx.insertInto('sys_user_role').values(roleIds.map(roleId => ({ user_id: userId, role_id: roleId }))).execute()
  }
  if (postIds.length) {
    await trx.insertInto('sys_user_post').values(postIds.map(postId => ({ user_id: userId, post_id: postId }))).execute()
  }
}

async function assertLinks(roleIds: number[], postIds: number[], admin: boolean) {
  if (!admin && roleIds.includes(1)) apiFail(403, '不能分配超级管理员角色')
  const db = useKysely()
  if (roleIds.length) {
    const rows = await db.selectFrom('sys_role').select('role_id').where('role_id', 'in', roleIds).execute()
    if (rows.length !== roleIds.length) apiFail(400, '所选角色不存在')
  }
  if (postIds.length) {
    const rows = await db.selectFrom('sys_post').select('post_id').where('post_id', 'in', postIds).execute()
    if (rows.length !== postIds.length) apiFail(400, '所选岗位不存在')
  }
}

function profile(body: Record<string, unknown>, creating: boolean) {
  const username = asText(body.username)
  const nickname = asText(body.nickname)
  const password = asText(body.password)
  const deptId = asInt(body.deptId)
  const email = asText(body.email)
  const phone = asText(body.phone)
  const sex = asInt(body.sex)
  const status = asInt(body.status) === 1 ? 1 : 0
  const remark = asText(body.remark)
  const roleIds = numList(body.roleIds)
  const postIds = numList(body.postIds)

  if (!/^[A-Za-z0-9_]{2,20}$/.test(username)) apiFail(400, '用户名需为 2-20 位字母、数字或下划线')
  if (!nickname || nickname.length > 30) apiFail(400, '请填写昵称')
  if (creating && password.length < 6) apiFail(400, '密码至少 6 位')
  if (!deptId) apiFail(400, '请选择部门')
  if (![0, 1, 2].includes(sex)) apiFail(400, '性别不正确')
  if (email.length > 100 || phone.length > 20 || remark.length > 500) apiFail(400, '邮箱、手机或备注过长')

  return { username, nickname, password, deptId, email, phone, sex, status, remark, roleIds, postIds }
}

export async function listUsers(event: H3Event) {
  const user = requireUser(event)
  const { query, page, pageSize, offset } = pageParams(event)
  const username = asText(query.username)
  const phone = asText(query.phone)
  const status = asText(query.status)
  const deptId = asInt(query.deptId)
  const filtered = useKysely()
    .selectFrom('sys_user as u')
    .leftJoin('sys_dept as d', 'd.dept_id', 'u.dept_id')
    .where('u.del_flag', '=', 0)
    .where(dataScope(user))
    .$if(Boolean(username), qb => qb.where(like('u.username', username)))
    .$if(Boolean(phone), qb => qb.where(like('u.phone', phone)))
    .$if(status === '0' || status === '1', qb => qb.where('u.status', '=', Number(status)))
    .$if(deptId > 0, qb => qb.where(sql<SqlBool>`(u.dept_id = ${deptId} OR FIND_IN_SET(${deptId}, d.ancestors))`))

  const totalRow = await filtered.select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await filtered
    .select([
      'u.user_id',
      'u.dept_id',
      sql<string>`IFNULL(d.dept_name, '')`.as('dept_name'),
      'u.username',
      'u.nickname',
      'u.email',
      'u.phone',
      'u.sex',
      'u.status',
      'u.remark',
      formatTime('u.create_time').as('create_time'),
      postNames.as('post_names'),
      roleNames.as('role_names'),
    ])
    .orderBy('u.user_id', 'desc')
    .limit(pageSize)
    .offset(offset)
    .execute()
  return { rows: rows.map(row => mapUser(row as UserRecord)), total: Number(totalRow.total || 0), page, pageSize }
}

export async function getUser(event: H3Event, userId: number) {
  const auth = requireUser(event)
  if (!userId) apiFail(400, '缺少用户')
  await assertUserScope(auth, userId)
  const db = useKysely()
  const row = await userQuery().where('u.user_id', '=', userId).where('u.del_flag', '=', 0).executeTakeFirst()
  if (!row) apiFail(404, '用户不存在')
  const roles = await db.selectFrom('sys_user_role').select('role_id').where('user_id', '=', userId).execute()
  const posts = await db.selectFrom('sys_user_post').select('post_id').where('user_id', '=', userId).execute()
  return {
    ...mapUser(row as UserRecord),
    roleIds: roles.map(item => Number(item.role_id)),
    postIds: posts.map(item => Number(item.post_id)),
  }
}

export async function createUser(event: H3Event, body: Record<string, unknown>) {
  const auth = requireUser(event)
  const form = profile(body, true)
  await assertDeptScope(auth, form.deptId)
  await assertLinks(form.roleIds, form.postIds, auth.admin)
  const db = useKysely()
  const exists = await db.selectFrom('sys_user').select('user_id').where('username', '=', form.username).executeTakeFirst()
  if (exists) apiFail(400, '用户名已存在')

  const userId = await db.transaction().execute(async (trx) => {
    const result = await trx.insertInto('sys_user').values({
      dept_id: form.deptId,
      username: form.username,
      nickname: form.nickname,
      password: hashPassword(form.password),
      email: form.email,
      phone: form.phone,
      sex: form.sex,
      status: form.status,
      remark: form.remark,
      del_flag: 0,
      login_ip: '',
    }).executeTakeFirstOrThrow()
    const id = insertId(result)
    await replaceLinks(trx, id, form.roleIds, form.postIds)
    return id
  })
  return { userId }
}

export async function updateUser(event: H3Event, body: Record<string, unknown>) {
  const auth = requireUser(event)
  const userId = asInt(body.userId)
  if (!userId) apiFail(400, '缺少用户')
  await assertUserScope(auth, userId)
  const form = profile(body, false)
  await assertDeptScope(auth, form.deptId)
  await assertLinks(form.roleIds, form.postIds, auth.admin)
  const db = useKysely()
  const exists = await db.selectFrom('sys_user').select('user_id')
    .where('username', '=', form.username)
    .where('user_id', '<>', userId)
    .executeTakeFirst()
  if (exists) apiFail(400, '用户名已存在')

  await db.transaction().execute(async (trx) => {
    await trx.updateTable('sys_user').set({
      dept_id: form.deptId,
      username: form.username,
      nickname: form.nickname,
      email: form.email,
      phone: form.phone,
      sex: form.sex,
      status: form.status,
      remark: form.remark,
    }).where('user_id', '=', userId).where('del_flag', '=', 0).execute()
    await replaceLinks(trx, userId, form.roleIds, form.postIds)
  })
  return { ok: true }
}

export async function resetPassword(event: H3Event, userId: number, body: Record<string, unknown>) {
  const auth = requireUser(event)
  let password = asText(body.password)
  if (!userId) apiFail(400, '缺少用户')
  await assertUserScope(auth, userId)
  const db = useKysely()
  if (!password) {
    const row = await db.selectFrom('sys_config').select('config_value').where('config_key', '=', 'sys.user.initPassword').executeTakeFirst()
    password = String(row?.config_value || 'admin123')
  }
  if (password.length < 6) apiFail(400, '密码至少 6 位')
  await db.updateTable('sys_user').set({ password: hashPassword(password) }).where('user_id', '=', userId).where('del_flag', '=', 0).execute()
  await db.deleteFrom('sys_session').where('user_id', '=', userId).execute()
  return { ok: true }
}

function csvCell(value: unknown) {
  const text = String(value ?? '')
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function failText(error: unknown) {
  if (error && typeof error === 'object' && 'data' in error) {
    const message = (error as { data?: { message?: string } }).data?.message
    if (message) return message
  }
  return error instanceof Error ? error.message : '失败'
}

export async function exportUsers(event: H3Event) {
  const auth = requirePerm(event, 'system:user:export')
  const query = getQuery(event)
  const username = asText(query.username)
  const phone = asText(query.phone)
  const status = asText(query.status)
  const deptId = asInt(query.deptId)
  const rows = await useKysely()
    .selectFrom('sys_user as u')
    .leftJoin('sys_dept as d', 'd.dept_id', 'u.dept_id')
    .select(['u.username', 'u.nickname', 'u.phone', 'u.email', 'u.dept_id'])
    .where('u.del_flag', '=', 0)
    .where(dataScope(auth))
    .$if(Boolean(username), qb => qb.where(like('u.username', username)))
    .$if(Boolean(phone), qb => qb.where(like('u.phone', phone)))
    .$if(status === '0' || status === '1', qb => qb.where('u.status', '=', Number(status)))
    .$if(deptId > 0, qb => qb.where(sql<SqlBool>`(u.dept_id = ${deptId} OR FIND_IN_SET(${deptId}, d.ancestors))`))
    .orderBy('u.user_id')
    .limit(5000)
    .execute()
  const lines = rows.map(row => [row.username, row.nickname, row.phone, row.email, row.dept_id ?? ''].map(csvCell).join(','))
  return { filename: 'users.csv', csv: `\uFEFF${['username', 'nickname', 'phone', 'email', 'deptId'].join(',')}\n${lines.join('\n')}` }
}

export async function importUsers(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'system:user:import')
  const form = check(body, { csv: { label: 'CSV', required: true, max: 200000 } })
  const lines = form.csv.replace(/^\uFEFF/, '').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const start = lines[0]?.toLowerCase().startsWith('username') ? 1 : 0
  let created = 0
  const errors: string[] = []
  for (const line of lines.slice(start)) {
    const cells = line.split(',').map(cell => cell.trim().replace(/^"|"$/g, ''))
    const [username, nickname, phone, email, deptId] = cells
    try {
      await createUser(event, {
        username,
        nickname: nickname || username,
        phone,
        email,
        deptId: Number(deptId || 0),
        password: 'admin123',
        sex: 0,
        status: 0,
        roleIds: [],
        postIds: [],
      })
      created += 1
    }
    catch (error) {
      errors.push(`${username || '空用户名'}：${failText(error)}`)
    }
  }
  return { created, errors }
}

export async function removeUser(event: H3Event, userId: number) {
  const auth = requireUser(event)
  if (!userId) apiFail(400, '缺少用户')
  if (userId === auth.userId) apiFail(400, '不能删除当前登录用户')
  if (userId === 1) apiFail(400, '不能删除超级管理员')
  await assertUserScope(auth, userId)
  const db = useKysely()
  await db.updateTable('sys_user').set({ del_flag: 1 }).where('user_id', '=', userId).execute()
  await db.deleteFrom('sys_session').where('user_id', '=', userId).execute()
  return { ok: true }
}
