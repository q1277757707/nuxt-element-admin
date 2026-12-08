import type { H3Event } from 'h3'
import { sql, type SqlBool } from 'kysely'

function mapDept(row: {
  dept_id: number
  parent_id: number
  dept_name: string
  order_num: number
  leader: string
  phone: string
  status: number
  create_time: string
}) {
  return {
    deptId: Number(row.dept_id),
    parentId: Number(row.parent_id),
    deptName: String(row.dept_name),
    orderNum: Number(row.order_num),
    leader: String(row.leader || ''),
    phone: String(row.phone || ''),
    status: Number(row.status),
    createTime: String(row.create_time || ''),
  }
}

async function ancestorOf(parentId: number) {
  if (!parentId) return '0'
  const row = await useKysely()
    .selectFrom('sys_dept')
    .select(['dept_id', 'ancestors'])
    .where('dept_id', '=', parentId)
    .where('del_flag', '=', 0)
    .executeTakeFirst()
  if (!row) apiFail(400, '上级部门不存在')
  return `${row.ancestors},${parentId}`
}

export async function listDepts(event: H3Event) {
  const user = requireUser(event)
  const name = asText(getQuery(event).deptName)
  const rows = await useKysely()
    .selectFrom('sys_dept as d')
    .select([
      'd.dept_id',
      'd.parent_id',
      'd.dept_name',
      'd.order_num',
      'd.leader',
      'd.phone',
      'd.status',
      formatTime('d.create_time').as('create_time'),
    ])
    .where('d.del_flag', '=', 0)
    .where(deptScope(user))
    .$if(Boolean(name), qb => qb.where(like('d.dept_name', name)))
    .orderBy('d.parent_id')
    .orderBy('d.order_num')
    .orderBy('d.dept_id')
    .execute()
  return { rows: rows.map(mapDept) }
}

export async function saveDept(event: H3Event, body: Record<string, unknown>, creating: boolean) {
  const auth = requireUser(event)
  const deptId = asInt(body.deptId)
  const parentId = asInt(body.parentId)
  const deptName = asText(body.deptName)
  const orderNum = asInt(body.orderNum)
  const leader = asText(body.leader)
  const phone = asText(body.phone)
  const status = asInt(body.status) === 1 ? 1 : 0

  if (!deptName || deptName.length > 100) apiFail(400, '请填写部门名称')
  if (leader.length > 50 || phone.length > 20) apiFail(400, '负责人或电话过长')
  if (!creating && !deptId) apiFail(400, '缺少部门')
  if (!creating && deptId === parentId) apiFail(400, '上级部门不能是自己')
  if (!parentId && !auth.admin) apiFail(403, '不能把部门设为顶级机构')
  if (parentId) await assertDeptScope(auth, parentId)
  if (!creating) await assertDeptScope(auth, deptId)

  const db = useKysely()
  if (!creating && parentId) {
    const loop = await db.selectFrom('sys_dept')
      .select('dept_id')
      .where('dept_id', '=', parentId)
      .where(eb => eb.or([
        eb('dept_id', '=', deptId),
        sql<SqlBool>`FIND_IN_SET(${deptId}, ancestors)`,
      ]))
      .executeTakeFirst()
    if (loop) apiFail(400, '上级部门不能选自己的下级')
  }

  const ancestors = await ancestorOf(parentId)
  if (creating) {
    const result = await db.insertInto('sys_dept').values({
      parent_id: parentId,
      ancestors,
      dept_name: deptName,
      order_num: orderNum,
      leader,
      phone,
      status,
      del_flag: 0,
    }).executeTakeFirstOrThrow()
    return { deptId: insertId(result) }
  }

  const current = await db.selectFrom('sys_dept').select('ancestors').where('dept_id', '=', deptId).where('del_flag', '=', 0).executeTakeFirst()
  if (!current) apiFail(404, '部门不存在')
  const oldPrefix = `${current.ancestors},${deptId}`
  const newPrefix = `${ancestors},${deptId}`

  await db.transaction().execute(async (trx) => {
    await trx.updateTable('sys_dept').set({
      parent_id: parentId,
      ancestors,
      dept_name: deptName,
      order_num: orderNum,
      leader,
      phone,
      status,
    }).where('dept_id', '=', deptId).where('del_flag', '=', 0).execute()
    if (oldPrefix !== newPrefix) {
      await trx.updateTable('sys_dept')
        .set({ ancestors: sql<string>`CONCAT(${newPrefix}, SUBSTRING(ancestors, CHAR_LENGTH(${oldPrefix}) + 1))` })
        .where('del_flag', '=', 0)
        .where(eb => eb.or([
          eb('ancestors', '=', oldPrefix),
          sql<SqlBool>`ancestors LIKE CONCAT(${oldPrefix}, ',%')`,
        ]))
        .execute()
    }
  })
  return { ok: true }
}

export async function removeDept(event: H3Event, deptId: number) {
  const auth = requireUser(event)
  if (!deptId) apiFail(400, '缺少部门')
  await assertDeptScope(auth, deptId)
  const db = useKysely()
  const child = await db.selectFrom('sys_dept').select('dept_id').where('parent_id', '=', deptId).where('del_flag', '=', 0).executeTakeFirst()
  if (child) apiFail(400, '请先删除下级部门')
  const user = await db.selectFrom('sys_user').select('user_id').where('dept_id', '=', deptId).where('del_flag', '=', 0).executeTakeFirst()
  if (user) apiFail(400, '部门下还有用户，不能删除')
  await db.updateTable('sys_dept').set({ del_flag: 1 }).where('dept_id', '=', deptId).execute()
  await db.deleteFrom('sys_role_dept').where('dept_id', '=', deptId).execute()
  return { ok: true }
}
