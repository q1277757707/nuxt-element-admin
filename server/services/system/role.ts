import type { H3Event } from 'h3'

const DATA_SCOPES = [1, 2, 3, 4, 5]

function mapRole(row: {
  role_id: number
  role_name: string
  role_key: string
  role_sort: number
  data_scope: number
  status: number
  remark: string
  create_time: string
}) {
  return {
    roleId: Number(row.role_id),
    roleName: String(row.role_name),
    roleKey: String(row.role_key),
    roleSort: Number(row.role_sort),
    dataScope: Number(row.data_scope),
    status: Number(row.status),
    remark: String(row.remark || ''),
    createTime: String(row.create_time || ''),
  }
}

function formOf(body: Record<string, unknown>) {
  const roleName = asText(body.roleName)
  const roleKey = asText(body.roleKey)
  const roleSort = asInt(body.roleSort)
  const rawScope = asInt(body.dataScope)
  const dataScope = DATA_SCOPES.includes(rawScope) ? rawScope : 5
  const status = asInt(body.status) === 1 ? 1 : 0
  const remark = asText(body.remark)
  const menuIds = numList(body.menuIds)
  if (!roleName || roleName.length > 30) apiFail(400, '请填写角色名称')
  if (!/^[A-Za-z][A-Za-z0-9_]{1,99}$/.test(roleKey)) apiFail(400, '权限字符需以字母开头，只能包含字母、数字和下划线')
  if (remark.length > 500) apiFail(400, '备注过长')
  return { roleName, roleKey, roleSort, dataScope, status, remark, menuIds }
}

async function assertMenus(menuIds: number[]) {
  if (!menuIds.length) return
  const rows = await useKysely().selectFrom('sys_menu').select('menu_id').where('menu_id', 'in', menuIds).execute()
  if (rows.length !== menuIds.length) apiFail(400, '所选菜单不存在')
}

async function saveMenus(roleId: number, menuIds: number[]) {
  await useKysely().transaction().execute(async (trx) => {
    await trx.deleteFrom('sys_role_menu').where('role_id', '=', roleId).execute()
    if (menuIds.length) {
      await trx.insertInto('sys_role_menu').values(menuIds.map(menuId => ({ role_id: roleId, menu_id: menuId }))).execute()
    }
  })
}

export async function listRoleOptions(_event: H3Event) {
  const rows = await useKysely().selectFrom('sys_role').select(['role_id', 'role_name', 'status']).orderBy('role_sort').orderBy('role_id').execute()
  return { rows: rows.map(row => ({ roleId: Number(row.role_id), roleName: String(row.role_name), status: Number(row.status) })) }
}

export async function getRole(event: H3Event, roleId: number) {
  if (!roleId) apiFail(400, '缺少角色')
  const db = useKysely()
  const row = await db.selectFrom('sys_role').select([
    'role_id',
    'role_name',
    'role_key',
    'role_sort',
    'data_scope',
    'status',
    'remark',
    formatTime('create_time').as('create_time'),
  ]).where('role_id', '=', roleId).executeTakeFirst()
  if (!row) apiFail(404, '角色不存在')
  const menus = await db.selectFrom('sys_role_menu').select('menu_id').where('role_id', '=', roleId).execute()
  const depts = await db.selectFrom('sys_role_dept').select('dept_id').where('role_id', '=', roleId).execute()
  return {
    ...mapRole(row),
    menuIds: menus.map(item => Number(item.menu_id)),
    deptIds: depts.map(item => Number(item.dept_id)),
  }
}

export async function listRoles(event: H3Event) {
  const { query, page, pageSize, offset } = pageParams(event)
  const roleName = asText(query.roleName)
  const roleKey = asText(query.roleKey)
  const status = asText(query.status)
  const filtered = useKysely()
    .selectFrom('sys_role')
    .$if(Boolean(roleName), qb => qb.where(like('role_name', roleName)))
    .$if(Boolean(roleKey), qb => qb.where(like('role_key', roleKey)))
    .$if(status === '0' || status === '1', qb => qb.where('status', '=', Number(status)))
  const totalRow = await filtered.select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await filtered.select([
    'role_id',
    'role_name',
    'role_key',
    'role_sort',
    'data_scope',
    'status',
    'remark',
    formatTime('create_time').as('create_time'),
  ]).orderBy('role_sort').orderBy('role_id').limit(pageSize).offset(offset).execute()
  return { rows: rows.map(mapRole), total: Number(totalRow.total || 0), page, pageSize }
}

export async function createRole(event: H3Event, body: Record<string, unknown>) {
  const form = formOf(body)
  if (form.roleKey === 'admin') apiFail(400, '不能创建 admin 权限字符')
  await assertMenus(form.menuIds)
  const db = useKysely()
  const exists = await db.selectFrom('sys_role').select('role_id').where('role_key', '=', form.roleKey).executeTakeFirst()
  if (exists) apiFail(400, '权限字符已存在')
  const result = await db.insertInto('sys_role').values({
    role_name: form.roleName,
    role_key: form.roleKey,
    role_sort: form.roleSort,
    data_scope: form.dataScope,
    status: form.status,
    remark: form.remark,
  }).executeTakeFirstOrThrow()
  const roleId = insertId(result)
  await saveMenus(roleId, form.menuIds)
  return { roleId }
}

export async function updateRole(event: H3Event, body: Record<string, unknown>) {
  const roleId = asInt(body.roleId)
  if (!roleId) apiFail(400, '缺少角色')
  const form = formOf(body)
  if (roleId === 1 && form.roleKey !== 'admin') apiFail(400, '不能修改超级管理员权限字符')
  if (roleId !== 1 && form.roleKey === 'admin') apiFail(400, '不能把权限字符改为 admin')
  await assertMenus(form.menuIds)
  const db = useKysely()
  const exists = await db.selectFrom('sys_role').select('role_id')
    .where('role_key', '=', form.roleKey)
    .where('role_id', '<>', roleId)
    .executeTakeFirst()
  if (exists) apiFail(400, '权限字符已存在')
  await db.updateTable('sys_role').set({
    role_name: form.roleName,
    role_key: form.roleKey,
    role_sort: form.roleSort,
    status: form.status,
    remark: form.remark,
  }).where('role_id', '=', roleId).execute()
  if (roleId !== 1) await saveMenus(roleId, form.menuIds)
  return { ok: true }
}

export async function saveRoleScope(event: H3Event, roleId: number, body: Record<string, unknown>) {
  const dataScope = asInt(body.dataScope)
  const deptIds = numList(body.deptIds)
  if (!roleId) apiFail(400, '缺少角色')
  if (roleId === 1) apiFail(400, '超级管理员固定为全部数据权限')
  if (!DATA_SCOPES.includes(dataScope)) apiFail(400, '数据范围不正确')
  if (dataScope === 2 && !deptIds.length) apiFail(400, '自定义数据权限需要选择部门')
  const db = useKysely()
  if (deptIds.length) {
    const rows = await db.selectFrom('sys_dept').select('dept_id').where('del_flag', '=', 0).where('dept_id', 'in', deptIds).execute()
    if (rows.length !== deptIds.length) apiFail(400, '所选部门不存在')
  }
  await db.transaction().execute(async (trx) => {
    await trx.updateTable('sys_role').set({ data_scope: dataScope }).where('role_id', '=', roleId).execute()
    await trx.deleteFrom('sys_role_dept').where('role_id', '=', roleId).execute()
    if (dataScope === 2) {
      await trx.insertInto('sys_role_dept').values(deptIds.map(deptId => ({ role_id: roleId, dept_id: deptId }))).execute()
    }
  })
  return { ok: true }
}

export async function removeRole(event: H3Event, roleId: number) {
  if (!roleId) apiFail(400, '缺少角色')
  if (roleId === 1) apiFail(400, '不能删除超级管理员')
  const db = useKysely()
  const used = await db.selectFrom('sys_user_role').select('user_id').where('role_id', '=', roleId).executeTakeFirst()
  if (used) apiFail(400, '角色已分配给用户，不能删除')
  await db.deleteFrom('sys_role_menu').where('role_id', '=', roleId).execute()
  await db.deleteFrom('sys_role_dept').where('role_id', '=', roleId).execute()
  await db.deleteFrom('sys_role').where('role_id', '=', roleId).execute()
  return { ok: true }
}
