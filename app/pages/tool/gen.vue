<script setup lang="ts">
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

interface FieldRow {
  name: string
  label: string
  type: 'varchar' | 'text' | 'int' | 'status' | 'datetime'
  length: number
  required: boolean
  list: boolean
  query: boolean
  form: boolean
}
interface Plan {
  route: string
  api: string
  perms: string[]
}

useHead({ title: '代码生成' })
const { can } = useCan()
const { data: state } = await useApiFetch<{ tables: string[] }>('/api/tool/gen/state')
const design = reactive({ title: '', table: 'biz_' })
const designRef = ref<FormInstance>()
const designRules: FormRules = {
  title: [requiredRule('业务名称')],
  table: [requiredRule('表名')],
}
const canExport = ref(true)
const canImport = ref(false)
const fields = ref<FieldRow[]>([blankField()])
const checking = ref(false)
const building = ref(false)
const errors = ref<string[]>([])
const plan = ref<Plan | null>(null)
const typeOptions = [
  { label: '文本', value: 'varchar' },
  { label: '多行文本', value: 'text' },
  { label: '整数', value: 'int' },
  { label: '状态', value: 'status' },
  { label: '日期时间', value: 'datetime' },
]

function blankField(): FieldRow {
  return { name: '', label: '', type: 'varchar', length: 100, required: true, list: true, query: false, form: true }
}
function addField() {
  fields.value.push(blankField())
}
function removeField(index: number) {
  fields.value.splice(index, 1)
}
function payload() {
  return { title: design.title, table: design.table, canExport: canExport.value, canImport: canImport.value, fields: fields.value }
}
async function checkDesign() {
  if (!await validateForm(designRef.value)) return
  checking.value = true
  errors.value = []
  plan.value = null
  try {
    const result = await apiPost<{ ok: boolean, errors: string[], plan: Plan | null }>('/api/tool/gen/check', payload())
    errors.value = result.errors
    plan.value = result.plan
    if (result.ok) ElMessage.success('设计合法，可以生成')
  }
  catch (reason) {
    notifyError(reason)
  }
  finally {
    checking.value = false
  }
}
async function build() {
  if (!await validateForm(designRef.value)) return
  building.value = true
  errors.value = []
  try {
    const result = await apiPost<Plan>('/api/tool/gen/build', payload())
    plan.value = result
    ElMessage.success(`已生成 ${result.route}，重新登录后可从菜单进入`)
  }
  catch (reason) {
    errors.value = [errorText(reason)]
  }
  finally {
    building.value = false
  }
}
</script>

<template>
  <div>
    <AdminPageHeader title="代码生成" subtitle="新建一张业务表。校验通过后会建表，并生成可用的页面、接口、路由和权限。已有的表不能再生成。">
      <el-button :loading="checking" @click="checkDesign">校验</el-button>
      <el-button v-if="can('tool:gen:build')" type="primary" :loading="building" @click="build">生成</el-button>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-alert v-if="errors.length" :title="errors.join('；')" type="error" show-icon :closable="false" />
      <el-alert v-else-if="plan" type="success" show-icon :closable="false">
        <template #title>路由 {{ plan.route }}，接口 {{ plan.api }}</template>
        <div>权限：{{ plan.perms.join('、') }}</div>
      </el-alert>
      <el-form ref="designRef" :model="design" :rules="designRules" label-width="96px" style="max-width: 820px; margin-top: 8px;">
        <el-form-item label="业务名称" prop="title">
          <el-input v-model="design.title" maxlength="30" placeholder="例如 客户资料" />
        </el-form-item>
        <el-form-item label="表名" prop="table">
          <el-input v-model="design.table" maxlength="31" placeholder="biz_customer" />
        </el-form-item>
        <el-form-item label="能力">
          <el-checkbox v-model="canExport">可导出</el-checkbox>
          <el-checkbox v-model="canImport">可导入</el-checkbox>
        </el-form-item>
      </el-form>
      <div style="margin-bottom: 10px;">
        <el-button type="primary" plain @click="addField">添加字段</el-button>
      </div>
      <el-table :data="fields" stripe>
        <el-table-column label="字段名" min-width="140">
          <template #default="{ row }"><el-input v-model="row.name" placeholder="title" /></template>
        </el-table-column>
        <el-table-column label="中文名" min-width="140">
          <template #default="{ row }"><el-input v-model="row.label" placeholder="标题" /></template>
        </el-table-column>
        <el-table-column label="类型" width="140">
          <template #default="{ row }">
            <el-select v-model="row.type">
              <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="长度" width="110">
          <template #default="{ row }"><el-input-number v-model="row.length" :min="1" :max="500" :disabled="row.type !== 'varchar'" controls-position="right" /></template>
        </el-table-column>
        <el-table-column label="必填" width="70">
          <template #default="{ row }"><el-checkbox v-model="row.required" /></template>
        </el-table-column>
        <el-table-column label="列表" width="70">
          <template #default="{ row }"><el-checkbox v-model="row.list" /></template>
        </el-table-column>
        <el-table-column label="查询" width="70">
          <template #default="{ row }"><el-checkbox v-model="row.query" /></template>
        </el-table-column>
        <el-table-column label="表单" width="70">
          <template #default="{ row }"><el-checkbox v-model="row.form" /></template>
        </el-table-column>
        <el-table-column label="" width="80">
          <template #default="{ $index }"><el-button link type="danger" @click="removeField($index)">删除</el-button></template>
        </el-table-column>
      </el-table>
      <p v-if="state?.tables.length" class="gen-note">已有业务表不会出现在生成里：{{ state.tables.join('、') }}</p>
    </el-card>
  </div>
</template>

<style scoped>
.gen-note {
  margin: 14px 0 0;
  color: var(--admin-muted, #64748b);
  font-size: 13px;
}
</style>
