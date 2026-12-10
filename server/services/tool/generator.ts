import type { H3Event } from 'h3'
import mysql from 'mysql2/promise'
import { access, mkdir, readdir, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { sql } from 'kysely'

type FieldType = 'varchar' | 'text' | 'int' | 'status' | 'datetime'

type Field = {
  name: string
  label: string
  type: FieldType
  length: number
  required: boolean
  list: boolean
  query: boolean
  form: boolean
}

type Spec = {
  title: string
  table: string
  canExport: boolean
  canImport: boolean
  fields: Field[]
}

const fieldTypes = new Set<FieldType>(['varchar', 'text', 'int', 'status', 'datetime'])
const reserved = new Set(['id', 'create_time'])

function camel(name: string) {
  return name.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase())
}

function pascal(name: string) {
  const text = camel(name)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function quote(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

async function withDb<T>(run: (connection: mysql.Connection) => Promise<T>) {
  const config = mysqlConfig()
  const connection = await mysql.createConnection({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    charset: 'utf8mb4',
  })
  try {
    return await run(connection)
  }
  finally {
    await connection.end()
  }
}

async function existingTables() {
  return withDb(async (connection) => {
    const [rows] = await connection.query(
      `SELECT table_name AS name FROM information_schema.tables WHERE table_schema = ? AND table_type = 'BASE TABLE'`,
      [mysqlConfig().database],
    )
    return new Set((rows as Array<Record<string, unknown>>).map(row => String(row.name)))
  })
}

function readSpec(body: Record<string, unknown>): { spec: Spec, errors: string[] } {
  const errors: string[] = []
  const title = asText(body.title)
  const table = asText(body.table).toLowerCase()
  const canExport = Boolean(body.canExport)
  const canImport = Boolean(body.canImport)
  if (!title) errors.push('请填写业务名称')
  else if (title.length > 30) errors.push('业务名称不能超过 30 个字')
  if (!/^[a-z][a-z0-9_]{1,30}$/.test(table)) errors.push('表名需为小写字母开头，只能含小写字母、数字和下划线，最长 31 位')
  else if (table.startsWith('sys_')) errors.push('系统表不能生成，请使用业务表名，例如 biz_notice')
  const rawFields = Array.isArray(body.fields) ? body.fields : []
  if (!rawFields.length) errors.push('至少添加一个字段')
  const names = new Set<string>()
  const fields: Field[] = []
  rawFields.forEach((item, index) => {
    const row = item && typeof item === 'object' ? item as Record<string, unknown> : {}
    const name = asText(row.name).toLowerCase()
    const label = asText(row.label)
    const type = asText(row.type) as FieldType
    const length = Math.min(500, Math.max(1, asInt(row.length) || 100))
    const prefix = `第 ${index + 1} 个字段`
    if (!/^[a-z][a-z0-9_]{0,30}$/.test(name)) errors.push(`${prefix}名不合法`)
    else if (reserved.has(name)) errors.push(`${prefix}不能使用保留名 ${name}`)
    else if (names.has(name)) errors.push(`字段 ${name} 重复`)
    else names.add(name)
    if (!label) errors.push(`${prefix}请填写中文名`)
    else if (label.length > 20) errors.push(`${label} 的中文名过长`)
    if (!fieldTypes.has(type)) errors.push(`${prefix}类型不正确`)
    fields.push({
      name,
      label: label || name,
      type: fieldTypes.has(type) ? type : 'varchar',
      length,
      required: Boolean(row.required),
      list: Boolean(row.list),
      query: Boolean(row.query),
      form: row.form !== false,
    })
  })
  if (fields.length && !fields.some(field => field.form)) errors.push('至少有一个字段出现在表单中')
  if (fields.length && !fields.some(field => field.list)) errors.push('至少有一个字段出现在列表中')
  return { spec: { title, table, canExport, canImport, fields }, errors }
}

async function occupyErrors(spec: Spec) {
  const errors: string[] = []
  if (!spec.table || spec.table.startsWith('sys_')) return errors
  const tables = await existingTables()
  if (tables.has(spec.table)) errors.push(`表 ${spec.table} 已存在，不能再生成`)
  const page = resolve(process.cwd(), 'app/pages/gen', `${spec.table}.vue`)
  const service = resolve(process.cwd(), 'server/services/gen', `${spec.table}.ts`)
  if (await access(page).then(() => true, () => false) || await access(service).then(() => true, () => false)) {
    errors.push(`模块 ${spec.table} 已经生成过`)
  }
  const menu = await useKysely().selectFrom('sys_menu').select('menu_id').where('path', '=', `/gen/${spec.table}`).executeTakeFirst()
  if (menu) errors.push(`路由 /gen/${spec.table} 已在菜单中`)
  return errors
}

function planOf(spec: Spec) {
  const perms = [`gen:${spec.table}:list`, `gen:${spec.table}:add`, `gen:${spec.table}:edit`, `gen:${spec.table}:remove`]
  if (spec.canExport) perms.push(`gen:${spec.table}:export`)
  if (spec.canImport) perms.push(`gen:${spec.table}:import`)
  return {
    route: `/gen/${spec.table}`,
    api: `/api/gen/${spec.table}`,
    perms,
  }
}

function columnSql(field: Field) {
  const name = `\`${field.name}\``
  if (field.type === 'varchar') return `${name} VARCHAR(${field.length}) NOT NULL DEFAULT ''`
  if (field.type === 'text') return `${name} TEXT NULL`
  if (field.type === 'int') return `${name} INT NOT NULL DEFAULT 0`
  if (field.type === 'status') return `${name} TINYINT NOT NULL DEFAULT 0`
  return `${name} DATETIME NULL`
}

function createSql(spec: Spec) {
  const columns = [
    '`id` INT UNSIGNED NOT NULL AUTO_INCREMENT',
    ...spec.fields.map(columnSql),
    '`create_time` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP',
    'PRIMARY KEY (`id`)',
  ]
  return `CREATE TABLE \`${spec.table}\` (\n  ${columns.join(',\n  ')}\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
}

function render(spec: Spec) {
  const name = pascal(spec.table)
  const listFields = spec.fields.filter(field => field.list)
  const queryFields = spec.fields.filter(field => field.query)
  const formFields = spec.fields.filter(field => field.form)
  const ruleLine = (field: Field) => {
    const prop = camel(field.name)
    if (field.type === 'int' || field.type === 'status') {
      const oneOf = field.type === 'status' ? ', oneOf: [0, 1]' : ''
      return `    ${prop}: { label: '${quote(field.label)}', type: 'int'${field.required ? ', required: true' : ''}${oneOf} },`
    }
    const max = field.type === 'varchar' ? `, max: ${field.length}` : field.type === 'text' ? ', max: 2000' : ''
    return `    ${prop}: { label: '${quote(field.label)}'${field.required ? ', required: true' : ''}${max} },`
  }
  const filterLine = (field: Field) => {
    const prop = camel(field.name)
    if (field.type === 'int' || field.type === 'status') {
      return `  const ${prop} = asText(query.${prop})\n  if (${prop} !== '') parts.push(sql\`${field.name} = \${Number(${prop})}\`)`
    }
    return `  const ${prop} = asText(query.${prop})\n  if (${prop}) parts.push(sql\`${field.name} LIKE \${likePattern(${prop})}\`)`
  }
  const selectSql = ['id', ...listFields.map(field => field.type === 'datetime' ? `DATE_FORMAT(${field.name}, '%Y-%m-%d %H:%i:%s') AS ${field.name}` : field.name), `DATE_FORMAT(create_time, '%Y-%m-%d %H:%i:%s') AS create_time`].join(', ')
  const mapLine = (field: { name: string, type?: FieldType }) => {
    const prop = camel(field.name)
    const numeric = field.type === 'int' || field.type === 'status' || field.name === 'id'
    return `      ${prop}: ${numeric ? `Number(row.${field.name} ?? 0)` : `String(row.${field.name} ?? '')`},`
  }
  const valueExpr = (field: Field) => field.type === 'datetime' ? `NULLIF(\${form.${camel(field.name)}}, '')` : `\${form.${camel(field.name)}}`
  const insertCols = formFields.map(field => field.name).join(', ')
  const insertVals = formFields.map(valueExpr).join(', ')
  const updateSets = formFields.map(field => `${field.name} = ${valueExpr(field)}`).join(', ')
  const exportHeader = ['id', ...listFields.map(field => field.name), 'create_time']
  const service = `import type { H3Event } from 'h3'
import { sql } from 'kysely'

function formOf(body: Record<string, unknown>) {
  return check(body, {
${formFields.map(ruleLine).join('\n')}
  })
}

export async function list${name}(event: H3Event) {
  requirePerm(event, 'gen:${spec.table}:list')
  const { query, page, pageSize, offset } = pageParams(event)
  const parts = [sql\`1 = 1\`]
${queryFields.map(filterLine).join('\n')}
  const where = sql.join(parts, sql\` AND \`)
  const db = useKysely()
  const total = await sql<{ total: number }>\`SELECT COUNT(*) AS total FROM ${spec.table} WHERE \${where}\`.execute(db)
  const rows = await sql<Record<string, unknown>>\`
    SELECT ${selectSql}
    FROM ${spec.table}
    WHERE \${where}
    ORDER BY id DESC
    LIMIT \${pageSize} OFFSET \${offset}
  \`.execute(db)
  return {
    rows: rows.rows.map(row => ({
${mapLine({ name: 'id' })}
${listFields.map(field => mapLine(field)).join('\n')}
      createTime: String(row.create_time ?? ''),
    })),
    total: Number(total.rows[0]?.total || 0),
    page,
    pageSize,
  }
}

export async function create${name}(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'gen:${spec.table}:add')
  const form = formOf(body)
  const result = await sql\`INSERT INTO ${spec.table} (${insertCols}) VALUES (${insertVals})\`.execute(useKysely())
  return { id: Number(result.insertId || 0) }
}

export async function update${name}(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'gen:${spec.table}:edit')
  const id = asInt(body.id)
  if (!id) apiFail(400, '缺少主键')
  const form = formOf(body)
  await sql\`UPDATE ${spec.table} SET ${updateSets} WHERE id = \${id}\`.execute(useKysely())
  return { ok: true }
}

export async function remove${name}(event: H3Event, id: number) {
  requirePerm(event, 'gen:${spec.table}:remove')
  if (!id) apiFail(400, '缺少主键')
  await sql\`DELETE FROM ${spec.table} WHERE id = \${id}\`.execute(useKysely())
  return { ok: true }
}
${spec.canExport ? `
export async function export${name}(event: H3Event) {
  requirePerm(event, 'gen:${spec.table}:export')
  const rows = await sql<Record<string, unknown>>\`SELECT ${selectSql} FROM ${spec.table} ORDER BY id DESC LIMIT 5000\`.execute(useKysely())
  const header = ${JSON.stringify(exportHeader)}
  const lines = rows.rows.map(row => header.map((key) => {
    const text = String(row[key] ?? '')
    return /[",\\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
  }).join(','))
  return { filename: '${spec.table}.csv', csv: '\\uFEFF' + header.join(',') + '\\n' + lines.join('\\n') }
}
` : ''}${spec.canImport ? `
export async function import${name}(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'gen:${spec.table}:import')
  const csv = check(body, { csv: { label: 'CSV', required: true, max: 200000 } }).csv
  const lines = csv.replace(/^\\uFEFF/, '').split(/\\r?\\n/).map(line => line.trim()).filter(Boolean)
  const start = lines[0]?.toLowerCase().includes('${formFields[0]?.name || 'id'}') ? 1 : 0
  let created = 0
  const errors: string[] = []
  for (const line of lines.slice(start)) {
    const cells = line.split(',').map(cell => cell.trim().replace(/^"|"$/g, ''))
    const payload: Record<string, unknown> = {}
    const keys = ${JSON.stringify(formFields.map(field => field.name))}
    keys.forEach((key, index) => { payload[key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase())] = cells[index] || '' })
    try {
      const form = formOf(payload)
      await sql\`INSERT INTO ${spec.table} (${insertCols}) VALUES (${insertVals})\`.execute(useKysely())
      created += 1
    }
    catch (error) {
      const message = error && typeof error === 'object' && 'data' in error ? (error as { data?: { message?: string } }).data?.message : ''
      errors.push(message || '导入失败')
    }
  }
  return { created, errors }
}
` : ''}`

  const draft = queryFields.map(field => `${camel(field.name)}: ''`).join(', ')
  const blank = formFields.map(field => `${camel(field.name)}: ${field.type === 'int' || field.type === 'status' ? '0' : "''"}`).join(', ')
  const search = queryFields.map((field) => {
    const prop = camel(field.name)
    if (field.type === 'status') {
      return `        <el-form-item label="${quote(field.label)}">
          <el-select v-model="draft.${prop}" clearable placeholder="全部" style="width: 120px;">
            <el-option label="正常" value="0" /><el-option label="停用" value="1" />
          </el-select>
        </el-form-item>`
    }
    return `        <el-form-item label="${quote(field.label)}"><el-input v-model="draft.${prop}" clearable @keyup.enter="search" /></el-form-item>`
  }).join('\n')
  const cols = listFields.map((field) => {
    const prop = camel(field.name)
    if (field.type === 'status') {
      return `        <el-table-column label="${quote(field.label)}" width="90"><template #default="{ row }"><el-tag :type="row.${prop} === 1 ? 'info' : 'success'">{{ row.${prop} === 1 ? '停用' : '正常' }}</el-tag></template></el-table-column>`
    }
    return `        <el-table-column prop="${prop}" label="${quote(field.label)}" />`
  }).join('\n')
  const inputs = formFields.map((field) => {
    const prop = camel(field.name)
    const propAttr = field.required ? ` prop="${prop}"` : ''
    if (field.type === 'text') return `        <el-form-item label="${quote(field.label)}"${propAttr}><el-input v-model="form.${prop}" type="textarea" :rows="3" /></el-form-item>`
    if (field.type === 'int') return `        <el-form-item label="${quote(field.label)}"${propAttr}><el-input-number v-model="form.${prop}" /></el-form-item>`
    if (field.type === 'status') return `        <el-form-item label="${quote(field.label)}"${propAttr}><el-radio-group v-model="form.${prop}"><el-radio :value="0">正常</el-radio><el-radio :value="1">停用</el-radio></el-radio-group></el-form-item>`
    if (field.type === 'datetime') return `        <el-form-item label="${quote(field.label)}"${propAttr}><el-date-picker v-model="form.${prop}" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></el-form-item>`
    return `        <el-form-item label="${quote(field.label)}"${propAttr}><el-input v-model="form.${prop}" /></el-form-item>`
  }).join('\n')
  const ruleLines = formFields.filter(field => field.required).map((field) => {
    const prop = camel(field.name)
    const choose = field.type === 'status' || field.type === 'datetime'
    return `  ${prop}: [{ required: true, message: '${choose ? '请选择' : '请填写'}${quote(field.label)}', trigger: '${choose ? 'change' : 'blur'}' }],`
  }).join('\n')
  const vue = `<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'

useHead({ title: '${quote(spec.title)}' })
const { can } = useCan()
const filters = reactive({ page: 1${draft ? `, ${draft}` : ''} })
const draft = reactive({ ${draft} })
const { data, pending, error, refresh } = await useApiFetch<{ rows: Record<string, any>[], total: number }>('/api/gen/${spec.table}', {
  query: computed(() => ({
    page: filters.page,
    pageSize: 10,
${queryFields.map(field => `    ${camel(field.name)}: filters.${camel(field.name)} || undefined,`).join('\n')}
  })),
})
const editorOpen = ref(false)
const saving = ref(false)
const actionError = ref('')
const form = reactive({ id: 0${blank ? `, ${blank}` : ''} })
const editorRef = ref<FormInstance>()
const rules: FormRules = {
${ruleLines}
}
${spec.canImport ? `const importOpen = ref(false)\nconst importCsv = ref('${formFields.map(field => field.name).join(',')}')\nconst importing = ref(false)` : ''}

function search() {
${queryFields.map(field => `  filters.${camel(field.name)} = draft.${camel(field.name)}`).join('\n')}
  filters.page = 1
}
function openCreate() {
  Object.assign(form, { id: 0${blank ? `, ${blank}` : ''} })
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
function openEdit(row: Record<string, any>) {
  Object.assign(form, row)
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
async function save() {
  if (!await validateForm(editorRef.value)) return
  saving.value = true
  actionError.value = ''
  try {
    await apiSave('/api/gen/${spec.table}', { ...form }, 'id')
    editorOpen.value = false
    ElMessage.success('保存成功')
    await refresh()
  }
  catch (reason) {
    actionError.value = errorText(reason)
  }
  finally {
    saving.value = false
  }
}
async function remove(row: Record<string, any>) {
  if (!await confirmAction('删除这条记录？')) return
  try {
    await apiDelete(\`/api/gen/${spec.table}/\${row.id}\`)
    ElMessage.success('已删除')
    await refresh()
  }
  catch (reason) {
    notifyError(reason)
  }
}
${spec.canExport ? `async function exportRows() {
  const result = await apiGet<{ filename: string, csv: string }>('/api/gen/${spec.table}/export', { page: 1, pageSize: 100 })
  const blob = new Blob([result.csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = result.filename
  link.click()
  URL.revokeObjectURL(url)
}` : ''}
${spec.canImport ? `async function importRows() {
  importing.value = true
  try {
    const result = await apiPost<{ created: number, errors: string[] }>('/api/gen/${spec.table}/import', { csv: importCsv.value })
    ElMessage.success('已导入 ' + result.created + ' 条')
    if (result.errors.length) notifyError(result.errors.slice(0, 3).join('；'))
    importOpen.value = false
    await refresh()
  }
  catch (reason) {
    notifyError(reason)
  }
  finally {
    importing.value = false
  }
}` : ''}
</script>

<template>
  <div>
    <AdminPageHeader title="${quote(spec.title)}" subtitle="维护 ${spec.table}。">
      ${spec.canExport ? `<el-button v-if="can('gen:${spec.table}:export')" @click="exportRows">导出</el-button>` : ''}
      ${spec.canImport ? `<el-button v-if="can('gen:${spec.table}:import')" @click="importOpen = true">导入</el-button>` : ''}
      <el-button v-if="can('gen:${spec.table}:add')" type="primary" @click="openCreate">新增</el-button>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-form v-if="${queryFields.length > 0}" inline @submit.prevent="search">
${search}
        <el-form-item><el-button type="primary" @click="search">查询</el-button></el-form-item>
      </el-form>
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
${cols}
        <el-table-column prop="createTime" label="创建时间" width="180" />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button v-if="can('gen:${spec.table}:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="can('gen:${spec.table}:remove')" link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="filters.page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
      </div>
    </el-card>
    <el-dialog class="admin-dialog" v-model="editorOpen" :title="form.id ? '编辑' : '新增'" width="640px">
      <el-form ref="editorRef" :model="form" :rules="rules" label-width="96px">
${inputs}
        <el-alert v-if="actionError" :title="actionError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="editorOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
    ${spec.canImport ? `<el-dialog class="admin-dialog" v-model="importOpen" title="导入" width="560px">
      <p>表头：${formFields.map(field => field.name).join(',')}。下面每一行是一条数据。</p>
      <el-input v-model="importCsv" type="textarea" :rows="8" />
      <template #footer>
        <el-button @click="importOpen = false">取消</el-button>
        <el-button type="primary" :loading="importing" @click="importRows">导入</el-button>
      </template>
    </el-dialog>` : ''}
  </div>
</template>
`
  const routes = [
    spec.canExport ? `    route.get('/export', export${name}, 'gen:${spec.table}:export')` : '',
    spec.canImport ? `    route.post('/import', '${quote(spec.title)}导入', import${name}, 'gen:${spec.table}:import')` : '',
    `    route.get('/', list${name}, 'gen:${spec.table}:list')`,
    `    route.post('/', '${quote(spec.title)}', create${name}, 'gen:${spec.table}:add')`,
    `    route.put('/', '${quote(spec.title)}', update${name}, 'gen:${spec.table}:edit')`,
    `    route.delete('/:id', '${quote(spec.title)}', 'id', remove${name}, 'gen:${spec.table}:remove')`,
  ].filter(Boolean)
  const imports = ['list', 'create', 'update', 'remove', spec.canExport ? 'export' : '', spec.canImport ? 'import' : ''].filter(Boolean).map(item => `${item}${name}`).join(', ')
  const router = `import { ${imports} } from '@@/server/services/gen/${spec.table}'
import { group } from '@@/server/kernel/router'

export function register${name}Routes() {
  group('/api/gen/${spec.table}', (route) => {
${routes.join('\n')}
  })
}
`
  return { vue, service, router }
}

async function writeRouterIndex() {
  const dir = resolve(process.cwd(), 'server/router/gen')
  const files = (await readdir(dir)).filter(file => file.endsWith('.ts') && file !== 'index.ts').sort()
  const modules = files.map(file => file.replace(/\.ts$/, ''))
  const source = modules.length
    ? `${modules.map(item => `import { register${pascal(item)}Routes } from './${item}'`).join('\n')}\n\nexport function registerGeneratedRoutes() {\n${modules.map(item => `  register${pascal(item)}Routes()`).join('\n')}\n}\n`
    : 'export function registerGeneratedRoutes() {}\n'
  await writeFile(join(dir, 'index.ts'), source, 'utf8')
}

async function ensureMenus(spec: Spec) {
  const db = useKysely()
  const parent = await db.selectFrom('sys_menu').select('menu_id').where('menu_id', '=', 40).executeTakeFirst()
  const buttons = [
    { name: spec.title, path: `/gen/${spec.table}`, type: 'C', perm: `gen:${spec.table}:list` },
    { name: '新增', path: '', type: 'F', perm: `gen:${spec.table}:add` },
    { name: '修改', path: '', type: 'F', perm: `gen:${spec.table}:edit` },
    { name: '删除', path: '', type: 'F', perm: `gen:${spec.table}:remove` },
  ]
  if (spec.canExport) buttons.push({ name: '导出', path: '', type: 'F', perm: `gen:${spec.table}:export` })
  if (spec.canImport) buttons.push({ name: '导入', path: '', type: 'F', perm: `gen:${spec.table}:import` })
  const list = await db.insertInto('sys_menu').values({
    parent_id: parent ? 40 : 0,
    menu_name: buttons[0]!.name,
    path: buttons[0]!.path,
    menu_type: 'C',
    perms: buttons[0]!.perm,
    icon: '',
    order_num: 20,
    visible: 1,
    status: 0,
  }).executeTakeFirstOrThrow()
  const menuId = insertId(list)
  const ids = [menuId]
  for (const button of buttons.slice(1)) {
    const result = await db.insertInto('sys_menu').values({
      parent_id: menuId,
      menu_name: button.name,
      path: '',
      menu_type: 'F',
      perms: button.perm,
      icon: '',
      order_num: ids.length,
      visible: 1,
      status: 0,
    }).executeTakeFirstOrThrow()
    ids.push(insertId(result))
  }
  for (const id of ids) {
    await sql`INSERT IGNORE INTO sys_role_menu (role_id, menu_id) VALUES (1, ${id})`.execute(db)
  }
}

async function checked(body: Record<string, unknown>) {
  const { spec, errors } = readSpec(body)
  if (!errors.length) errors.push(...await occupyErrors(spec))
  return { spec, errors, plan: errors.length ? null : planOf(spec) }
}

export async function genState(event: H3Event) {
  requirePerm(event, 'tool:gen:list')
  const tables = [...await existingTables()].filter(name => !name.startsWith('sys_')).sort()
  return { tables }
}

export async function checkGen(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'tool:gen:list')
  const result = await checked(body)
  return { ok: result.errors.length === 0, errors: result.errors, plan: result.plan, sql: result.errors.length ? '' : createSql(result.spec) }
}

export async function buildGen(event: H3Event, body: Record<string, unknown>) {
  requirePerm(event, 'tool:gen:build')
  const result = await checked(body)
  if (result.errors.length) apiFail(400, result.errors[0] || '设计不合法')
  const spec = result.spec
  const source = render(spec)
  const pageDir = resolve(process.cwd(), 'app/pages/gen')
  const serviceDir = resolve(process.cwd(), 'server/services/gen')
  const routerDir = resolve(process.cwd(), 'server/router/gen')
  await mkdir(pageDir, { recursive: true })
  await mkdir(serviceDir, { recursive: true })
  await mkdir(routerDir, { recursive: true })
  const pageFile = join(pageDir, `${spec.table}.vue`)
  const serviceFile = join(serviceDir, `${spec.table}.ts`)
  const routerFile = join(routerDir, `${spec.table}.ts`)
  await writeFile(pageFile, source.vue, 'utf8')
  await writeFile(serviceFile, source.service, 'utf8')
  await writeFile(routerFile, source.router, 'utf8')
  try {
    await withDb(connection => connection.query(createSql(spec)))
    await ensureMenus(spec)
    await writeRouterIndex()
  }
  catch (error) {
    await unlink(pageFile).catch(() => undefined)
    await unlink(serviceFile).catch(() => undefined)
    await unlink(routerFile).catch(() => undefined)
    await withDb(connection => connection.query(`DROP TABLE IF EXISTS \`${spec.table}\``)).catch(() => undefined)
    await writeRouterIndex()
    throw error
  }
  return { ...planOf(spec), table: spec.table }
}
