<script setup lang="ts">
import type { Dept, Menu, PageResult, Role } from '@@/shared/types/system'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { rowsToTree } from '@@/shared/utils/tree'

const scopes = [
  { value: 1, label: '全部数据权限' },
  { value: 2, label: '自定义数据权限' },
  { value: 3, label: '本部门数据权限' },
  { value: 4, label: '本部门及以下数据权限' },
  { value: 5, label: '仅本人数据权限' },
]
useHead({ title: '角色管理' })
const { can } = useCan()
const filters = reactive({ page: 1, roleName: '', roleKey: '', status: '' })
const draft = reactive({ roleName: '', roleKey: '', status: '' })
const { data, pending, error, refresh } = await useApiFetch<PageResult<Role>>('/api/system/role', {
  query: computed(() => ({
    page: filters.page,
    pageSize: 10,
    roleName: filters.roleName || undefined,
    roleKey: filters.roleKey || undefined,
    status: filters.status || undefined,
  })),
})
const { data: menuData } = await useApiFetch<{ rows: Menu[] }>('/api/system/menu')
const { data: deptData } = await useApiFetch<{ rows: Dept[] }>('/api/system/dept')
const menuTree = computed(() => rowsToTree(menuData.value?.rows || [], 'menuId', 'parentId', 'menuName'))
const deptTree = computed(() => rowsToTree(deptData.value?.rows || [], 'deptId', 'parentId', 'deptName'))
const editorOpen = ref(false)
const scopeOpen = ref(false)
const saving = ref(false)
const actionError = ref('')
const menuTreeRef = ref()
const deptTreeRef = ref()
const editorRef = ref<FormInstance>()
const scopeRef = ref<FormInstance>()
const form = reactive({ roleId: 0, roleName: '', roleKey: '', roleSort: 0, status: 0, remark: '', menuIds: [] as number[] })
const scopeForm = reactive({ roleId: 0, roleName: '', dataScope: 5, deptIds: [] as number[] })
const rules: FormRules = {
  roleName: [requiredRule('角色名称')],
  roleKey: [requiredRule('权限字符')],
}
const scopeRules = computed<FormRules>(() => ({
  deptIds: scopeForm.dataScope === 2
    ? [{
        required: true,
        validator: (_rule, _value, callback) => {
          if (!checkedIds(deptTreeRef.value).length) callback(new Error('请选择部门'))
          else callback()
        },
        trigger: 'change',
      }]
    : [],
}))

function scopeLabel(value: number) {
  return scopes.find(item => item.value === value)?.label || ''
}
function search() {
  Object.assign(filters, draft, { page: 1 })
}
function openCreate() {
  Object.assign(form, { roleId: 0, roleName: '', roleKey: '', roleSort: 0, status: 0, remark: '', menuIds: [] })
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
async function openEdit(row: Role | Record<string, any>) {
  const detail = await apiGet<Role>(`/api/system/role/${row.roleId}`)
  Object.assign(form, { roleId: detail.roleId, roleName: detail.roleName, roleKey: detail.roleKey, roleSort: detail.roleSort, status: detail.status, remark: detail.remark, menuIds: detail.menuIds || [] })
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
  await nextTick()
  menuTreeRef.value?.setCheckedKeys(form.menuIds)
}
async function openScope(row: Role | Record<string, any>) {
  const detail = await apiGet<Role>(`/api/system/role/${row.roleId}`)
  Object.assign(scopeForm, { roleId: detail.roleId, roleName: detail.roleName, dataScope: detail.dataScope, deptIds: detail.deptIds || [] })
  actionError.value = ''
  scopeOpen.value = true
  await nextTick()
  deptTreeRef.value?.setCheckedKeys(scopeForm.deptIds)
}
function checkedIds(treeRef: { getCheckedKeys: (leafOnly?: boolean) => number[], getHalfCheckedKeys: () => number[] } | undefined) {
  if (!treeRef) return []
  return [...treeRef.getCheckedKeys(false), ...treeRef.getHalfCheckedKeys()]
}
async function save() {
  if (!await validateForm(editorRef.value)) return
  saving.value = true
  actionError.value = ''
  if (form.roleId !== 1) form.menuIds = checkedIds(menuTreeRef.value)
  try {
    await apiSave('/api/system/role', { ...form }, 'roleId')
    editorOpen.value = false
    ElMessage.success('保存成功')
    await refresh()
    await refreshNuxtData('auth-menus')
  }
  catch (reason) {
    actionError.value = errorText(reason)
  }
  finally {
    saving.value = false
  }
}
async function saveScope() {
  if (scopeForm.dataScope === 2) scopeForm.deptIds = checkedIds(deptTreeRef.value)
  if (!await validateForm(scopeRef.value)) return
  saving.value = true
  actionError.value = ''
  try {
    await apiPut(`/api/system/role/${scopeForm.roleId}/scope`, { dataScope: scopeForm.dataScope, deptIds: scopeForm.deptIds })
    scopeOpen.value = false
    ElMessage.success('数据权限已保存')
    await refresh()
  }
  catch (reason) {
    actionError.value = errorText(reason)
  }
  finally {
    saving.value = false
  }
}
async function remove(row: Role | Record<string, any>) {
  if (!await confirmAction(`删除角色 ${row.roleName}？`)) return
  try {
    await apiDelete(`/api/system/role/${row.roleId}`)
    ElMessage.success('已删除')
    await refresh()
  }
  catch (reason) {
    notifyError(reason)
  }
}
</script>

<template>
  <div>
    <AdminPageHeader title="角色管理" subtitle="分配菜单权限、数据范围与角色标识。">
      <el-button v-if="can('system:role:add')" type="primary" @click="openCreate">新增角色</el-button>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-form inline @submit.prevent="search">
        <el-form-item label="角色名称"><el-input v-model="draft.roleName" clearable @keyup.enter="search" /></el-form-item>
        <el-form-item label="权限字符"><el-input v-model="draft.roleKey" clearable @keyup.enter="search" /></el-form-item>
        <el-form-item label="状态">
          <el-select v-model="draft.status" clearable placeholder="全部" style="width: 120px;">
            <el-option label="正常" value="0" />
            <el-option label="停用" value="1" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button type="primary" @click="search">查询</el-button></el-form-item>
      </el-form>
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
        <el-table-column prop="roleName" label="名称" />
        <el-table-column prop="roleKey" label="权限字符" />
        <el-table-column prop="roleSort" label="排序" width="80" />
        <el-table-column label="数据范围" min-width="180">
          <template #default="{ row }">{{ scopeLabel(row.dataScope) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'info' : 'success'">{{ row.status === 1 ? '停用' : '正常' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220">
          <template #default="{ row }">
            <el-button v-if="can('system:role:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="can('system:role:edit') && row.roleId !== 1" link type="primary" @click="openScope(row)">数据权限</el-button>
            <el-button v-if="can('system:role:remove') && row.roleId !== 1" link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="filters.page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
      </div>
    </el-card>

    <el-dialog class="admin-dialog" v-model="editorOpen" :title="form.roleId ? '编辑角色' : '新增角色'" width="680px">
      <el-form ref="editorRef" :model="form" :rules="rules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="名称" prop="roleName"><el-input v-model="form.roleName" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="权限字符" prop="roleKey"><el-input v-model="form.roleKey" :disabled="form.roleId === 1" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="排序"><el-input-number v-model="form.roleSort" :min="0" /></el-form-item></el-col>
          <el-col :span="12">
            <el-form-item label="状态">
              <el-radio-group v-model="form.status"><el-radio :value="0">正常</el-radio><el-radio :value="1">停用</el-radio></el-radio-group>
            </el-form-item>
          </el-col>
          <el-col :span="24"><el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item></el-col>
        </el-row>
        <el-form-item v-if="form.roleId !== 1" label="菜单权限">
          <el-tree
            ref="menuTreeRef"
            :data="menuTree"
            show-checkbox
            node-key="id"
            default-expand-all
            :props="{ label: 'label', children: 'children' }"
            style="width: 100%; max-height: 320px; overflow: auto;"
          />
        </el-form-item>
        <el-alert v-else title="超级管理员拥有全部菜单" type="info" show-icon :closable="false" />
        <el-alert v-if="actionError" style="margin-top: 12px;" :title="actionError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="editorOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog class="admin-dialog" v-model="scopeOpen" :title="`数据权限 · ${scopeForm.roleName}`" width="520px">
      <el-form ref="scopeRef" :model="scopeForm" :rules="scopeRules" label-width="90px">
        <el-form-item label="数据范围">
          <el-select v-model="scopeForm.dataScope" style="width: 100%;">
            <el-option v-for="item in scopes" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="scopeForm.dataScope === 2" label="部门" prop="deptIds">
          <el-tree
            ref="deptTreeRef"
            :data="deptTree"
            show-checkbox
            node-key="id"
            default-expand-all
            :props="{ label: 'label', children: 'children' }"
          />
        </el-form-item>
        <el-alert v-if="actionError" style="margin-top: 12px;" :title="actionError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="scopeOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveScope">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
