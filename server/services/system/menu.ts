import type { H3Event } from 'h3'

function mapMenu(row: {
  menu_id: number
  parent_id: number
  menu_name: string
  path: string
  menu_type: string
  perms: string
  icon: string
  order_num: number
  visible: number
  status: number
}) {
  return {
    menuId: Number(row.menu_id),
    parentId: Number(row.parent_id),
    menuName: String(row.menu_name),
    path: String(row.path || ''),
    menuType: String(row.menu_type),
    perms: String(row.perms || ''),
    icon: String(row.icon || ''),
    orderNum: Number(row.order_num),
    visible: Number(row.visible),
    status: Number(row.status),
  }
}

function formOf(body: Record<string, unknown>) {
  const menuName = asText(body.menuName)
  const parentId = asInt(body.parentId)
  const menuType = asText(body.menuType)
  const path = asText(body.path)
  const perms = asText(body.perms)
  const icon = asText(body.icon)
  const orderNum = asInt(body.orderNum)
  const visible = asInt(body.visible) === 0 ? 0 : 1
  const status = asInt(body.status) === 1 ? 1 : 0
  if (!menuName || menuName.length > 50) apiFail(400, '请填写菜单名称')
  if (!['M', 'C', 'F'].includes(menuType)) apiFail(400, '菜单类型不正确')
  if (menuType === 'C' && !path.startsWith('/')) apiFail(400, '菜单路由需要以 / 开头')
  if (menuType === 'F' && !/^[a-z][\w:.-]{1,99}$/.test(perms)) apiFail(400, '请填写按钮权限标识，例如 system:user:add')
  if (path.length > 200 || perms.length > 100 || icon.length > 50) apiFail(400, '路由、权限或图标过长')
  return { menuName, parentId, menuType, path: menuType === 'F' ? '' : path, perms: menuType === 'M' ? '' : perms, icon, orderNum, visible, status }
}

export async function listMenus(event: H3Event) {
  const rows = await useKysely()
    .selectFrom('sys_menu')
    .select(['menu_id', 'parent_id', 'menu_name', 'path', 'menu_type', 'perms', 'icon', 'order_num', 'visible', 'status'])
    .orderBy('parent_id')
    .orderBy('order_num')
    .orderBy('menu_id')
    .execute()
  return { rows: rows.map(mapMenu) }
}

export async function createMenu(event: H3Event, body: Record<string, unknown>) {
  const form = formOf(body)
  const db = useKysely()
  if (form.parentId) {
    const parent = await db.selectFrom('sys_menu').select('menu_id').where('menu_id', '=', form.parentId).executeTakeFirst()
    if (!parent) apiFail(400, '上级菜单不存在')
  }
  const result = await db.insertInto('sys_menu').values({
    parent_id: form.parentId,
    menu_name: form.menuName,
    path: form.path,
    menu_type: form.menuType,
    perms: form.perms,
    icon: form.icon,
    order_num: form.orderNum,
    visible: form.visible,
    status: form.status,
  }).executeTakeFirstOrThrow()
  const menuId = insertId(result)
  await db.insertInto('sys_role_menu').ignore().values({ role_id: 1, menu_id: menuId }).execute()
  return { menuId }
}

export async function updateMenu(event: H3Event, body: Record<string, unknown>) {
  const menuId = asInt(body.menuId)
  if (!menuId) apiFail(400, '缺少菜单')
  const form = formOf(body)
  if (form.parentId === menuId) apiFail(400, '上级菜单不能是自己')
  const db = useKysely()
  if (form.parentId) {
    let current = form.parentId
    const seen = new Set<number>()
    while (current && !seen.has(current)) {
      if (current === menuId) apiFail(400, '上级菜单不能选自己的下级')
      seen.add(current)
      const row = await db.selectFrom('sys_menu').select('parent_id').where('menu_id', '=', current).executeTakeFirst()
      current = Number(row?.parent_id || 0)
    }
  }
  await db.updateTable('sys_menu').set({
    parent_id: form.parentId,
    menu_name: form.menuName,
    path: form.path,
    menu_type: form.menuType,
    perms: form.perms,
    icon: form.icon,
    order_num: form.orderNum,
    visible: form.visible,
    status: form.status,
  }).where('menu_id', '=', menuId).execute()
  return { ok: true }
}

export async function removeMenu(event: H3Event, menuId: number) {
  if (!menuId) apiFail(400, '缺少菜单')
  const db = useKysely()
  const child = await db.selectFrom('sys_menu').select('menu_id').where('parent_id', '=', menuId).executeTakeFirst()
  if (child) apiFail(400, '请先删除下级菜单')
  await db.deleteFrom('sys_role_menu').where('menu_id', '=', menuId).execute()
  await db.deleteFrom('sys_menu').where('menu_id', '=', menuId).execute()
  return { ok: true }
}
