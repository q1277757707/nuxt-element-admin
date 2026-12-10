<script setup lang="ts">
import type { Dept } from '@@/shared/types/system'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Grid, OfficeBuilding, Search } from '@element-plus/icons-vue'
import { rowsToTree, treeOptions, type TreeItem } from '@@/shared/utils/tree'

interface UserRow {
  userId: number
  deptId: number | null
  deptName: string
  username: string
  nickname: string
  email: string
  phone: string
  sex: number
  status: number
  remark: string
  createTime: string
  postNames: string
  roleNames: string
  roleIds?: number[]
  postIds?: number[]
}

useHead({ title: '用户管理' })
const { can } = useCan()
const filters = reactive({ page: 1, username: '', phone: '', status: '', deptId: 0 })
const draft = reactive({ username: '', phone: '', status: '' })
const { data, pending, error, refresh } = await useApiFetch<{ rows: UserRow[], total: number }>('/api/system/user', {
  query: computed(() => ({
    page: filters.page,
    pageSize: 10,
    username: filters.username || undefined,
    phone: filters.phone || undefined,
    status: filters.status || undefined,
    deptId: filters.deptId || undefined,
  })),
})
const { data: deptData } = await useApiFetch<{ rows: Dept[] }>('/api/system/dept')
const { data: postData } = await useApiFetch<{ rows: Array<{ postId: number, postName: string }> }>('/api/system/post/options')
const { data: roleData } = await useApiFetch<{ rows: Array<{ roleId: number, roleName: string }> }>('/api/system/role/options')

const deptTree = computed(() => rowsToTree(deptData.value?.rows || [], 'deptId', 'parentId', 'deptName'))
const deptOptions = computed(() => treeOptions(deptTree.value))
const deptKeyword = ref('')
const deptTreeRef = ref<{ filter: (v: string) => void, setCurrentKey: (key?: number | null) => void }>()
const activeDeptName = computed(() => (filters.deptId ? findDeptLabel(deptTree.value, filters.deptId) : ''))

function findDeptLabel(nodes: TreeItem<Dept>[], id: number): string {
  for (const node of nodes) {
    if (node.id === id) return node.label
    const child = findDeptLabel(node.children, id)
    if (child) return child
  }
  return ''
}

function filterDeptNode(value: string, data: TreeItem<Dept>) {
  if (!value) return true
  return data.label.toLowerCase().includes(value.trim().toLowerCase())
}

watch(deptKeyword, (value) => {
  deptTreeRef.value?.filter(value)
})

watch([deptTree, () => filters.deptId], () => {
  nextTick(() => {
    deptTreeRef.value?.setCurrentKey(filters.deptId || null)
  })
}, { immediate: true })
const editorOpen = ref(false)
const passwordOpen = ref(false)
const saving = ref(false)
const actionError = ref('')
const form = reactive(blank())
const editorRef = ref<FormInstance>()
const rules = computed<FormRules>(() => ({
  username: [requiredRule('用户名')],
  nickname: [requiredRule('昵称')],
  password: form.userId ? [] : [requiredRule('密码')],
  deptId: [chooseRule('部门')],
}))
const passwordForm = reactive({ userId: 0, username: '', password: '' })
const importOpen = ref(false)
const importCsv = ref('username,nickname,phone,email,deptId')
const importing = ref(false)

function blank() {
  return { userId: 0, username: '', nickname: '', password: '', deptId: undefined as number | undefined, email: '', phone: '', sex: 0, status: 0, remark: '', roleIds: [] as number[], postIds: [] as number[] }
}
function search() {
  filters.username = draft.username
  filters.phone = draft.phone
  filters.status = draft.status
  filters.page = 1
}
function chooseDept(id: number) {
  filters.deptId = id
  filters.page = 1
}
function openCreate() {
  Object.assign(form, blank())
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
async function openEdit(row: UserRow | Record<string, any>) {
  actionError.value = ''
  const detail = await apiGet<UserRow>(`/api/system/user/${row.userId}`)
  Object.assign(form, blank(), detail, { password: '', deptId: detail.deptId || undefined })
  editorOpen.value = true
  resetForm(editorRef)
}
function openReset(row: UserRow | Record<string, any>) {
  passwordForm.userId = row.userId
  passwordForm.username = row.username
  passwordForm.password = ''
  actionError.value = ''
  passwordOpen.value = true
}
async function save() {
  if (!await validateForm(editorRef.value)) return
  saving.value = true
  actionError.value = ''
  try {
    await apiSave('/api/system/user', { ...form, deptId: form.deptId || 0 }, 'userId')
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
async function resetPassword() {
  saving.value = true
  actionError.value = ''
  try {
    await apiPut(`/api/system/user/${passwordForm.userId}/password`, { password: passwordForm.password })
    passwordOpen.value = false
    ElMessage.success('密码已重置')
  }
  catch (reason) {
    actionError.value = errorText(reason)
  }
  finally {
    saving.value = false
  }
}
async function exportUsers() {
  try {
    const result = await apiGet<{ filename: string, csv: string }>('/api/system/user/export', {
      username: filters.username || undefined,
      phone: filters.phone || undefined,
      status: filters.status || undefined,
      deptId: filters.deptId || undefined,
    })
    const blob = new Blob([result.csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = result.filename
    link.click()
    URL.revokeObjectURL(url)
  }
  catch (reason) {
    notifyError(reason)
  }
}
async function importUsers() {
  importing.value = true
  try {
    const result = await apiPost<{ created: number, errors: string[] }>('/api/system/user/import', { csv: importCsv.value })
    ElMessage.success(`已导入 ${result.created} 条`)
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
}
async function remove(row: UserRow | Record<string, any>) {
  if (!await confirmAction(`删除用户 ${row.username}？`)) return
  try {
    await apiDelete(`/api/system/user/${row.userId}`)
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
    <AdminPageHeader title="用户管理" subtitle="按部门筛选账号，维护角色、岗位与登录信息。">
      <el-button v-if="can('system:user:export')" @click="exportUsers">导出</el-button>
      <el-button v-if="can('system:user:import')" @click="importOpen = true">导入</el-button>
      <el-button v-if="can('system:user:add')" type="primary" @click="openCreate">新增用户</el-button>
    </AdminPageHeader>
    <div class="user-layout">
      <el-card class="dept-panel tree-card" shadow="never">
        <template #header>
          <button type="button" class="dept-panel__all" :class="{ 'is-active': !filters.deptId }" @click="chooseDept(0)">
            <span class="dept-panel__all-icon"><el-icon><Grid /></el-icon></span>
            <span class="dept-panel__all-text">
              <strong>全部部门</strong>
              <small>查看所有用户</small>
            </span>
          </button>
        </template>
        <el-input
          v-model="deptKeyword"
          class="dept-panel__search"
          placeholder="搜索部门名称"
          clearable
          :prefix-icon="Search"
        />
        <el-scrollbar class="dept-panel__tree">
          <el-tree
            ref="deptTreeRef"
            class="dept-tree"
            :data="deptTree"
            node-key="id"
            default-expand-all
            highlight-current
            :expand-on-click-node="false"
            :props="{ label: 'label', children: 'children' }"
            :filter-node-method="filterDeptNode"
            @node-click="(node: TreeItem<Dept>) => chooseDept(node.id)"
          >
            <template #default="{ node }">
              <span class="dept-tree__node" :title="node.label">
                <el-icon class="dept-tree__icon"><OfficeBuilding /></el-icon>
                <span class="dept-tree__label">{{ node.label }}</span>
              </span>
            </template>
          </el-tree>
          <el-empty v-if="!deptTree.length" description="暂无部门" :image-size="56" />
        </el-scrollbar>
      </el-card>
      <el-card class="user-main-card" shadow="never">
        <div v-if="filters.deptId && activeDeptName" class="user-dept-tag">
          <el-icon><OfficeBuilding /></el-icon>
          <span>部门：<b>{{ activeDeptName }}</b></span>
          <el-button link type="primary" @click="chooseDept(0)">清除筛选</el-button>
        </div>
        <el-form inline @submit.prevent="search">
          <el-form-item label="用户名"><el-input v-model="draft.username" clearable @keyup.enter="search" /></el-form-item>
          <el-form-item label="手机"><el-input v-model="draft.phone" clearable @keyup.enter="search" /></el-form-item>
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
          <el-table-column prop="username" label="用户名" />
          <el-table-column prop="nickname" label="昵称" />
          <el-table-column prop="deptName" label="部门" />
          <el-table-column prop="postNames" label="岗位" />
          <el-table-column prop="roleNames" label="角色" />
          <el-table-column prop="phone" label="手机" />
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'info' : 'success'">{{ row.status === 1 ? '停用' : '正常' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="220" fixed="right">
            <template #default="{ row }">
              <el-button v-if="can('system:user:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button v-if="can('system:user:resetPwd')" link type="primary" @click="openReset(row)">重置密码</el-button>
              <el-button v-if="can('system:user:remove')" link type="danger" @click="remove(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div class="pager">
          <el-pagination v-model:current-page="filters.page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
        </div>
      </el-card>
    </div>

    <el-dialog class="admin-dialog" v-model="editorOpen" :title="form.userId ? '编辑用户' : '新增用户'" width="720px">
      <el-form ref="editorRef" :model="form" :rules="rules" label-width="80px">
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="用户名" prop="username"><el-input v-model="form.username" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="昵称" prop="nickname"><el-input v-model="form.nickname" /></el-form-item></el-col>
          <el-col v-if="!form.userId" :span="12"><el-form-item label="密码" prop="password"><el-input v-model="form.password" type="password" show-password /></el-form-item></el-col>
          <el-col :span="12">
            <el-form-item label="部门" prop="deptId">
              <el-select v-model="form.deptId" placeholder="请选择" style="width: 100%;">
                <el-option v-for="item in deptOptions" :key="item.id" :label="item.label" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12"><el-form-item label="手机"><el-input v-model="form.phone" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="邮箱"><el-input v-model="form.email" /></el-form-item></el-col>
          <el-col :span="12">
            <el-form-item label="性别">
              <el-select v-model="form.sex" style="width: 100%;">
                <el-option label="未知" :value="0" />
                <el-option label="男" :value="1" />
                <el-option label="女" :value="2" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态">
              <el-radio-group v-model="form.status">
                <el-radio :value="0">正常</el-radio>
                <el-radio :value="1">停用</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col :span="24"><el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item></el-col>
          <el-col :span="24">
            <el-form-item label="角色">
              <el-checkbox-group v-model="form.roleIds">
                <el-checkbox v-for="role in roleData?.rows || []" :key="role.roleId" :value="role.roleId">{{ role.roleName }}</el-checkbox>
              </el-checkbox-group>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="岗位">
              <el-checkbox-group v-model="form.postIds">
                <el-checkbox v-for="post in postData?.rows || []" :key="post.postId" :value="post.postId">{{ post.postName }}</el-checkbox>
              </el-checkbox-group>
            </el-form-item>
          </el-col>
        </el-row>
        <el-alert v-if="actionError" :title="actionError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="editorOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog class="admin-dialog" v-model="importOpen" title="导入用户" width="560px">
      <p>每行一条：username,nickname,phone,email,deptId。密码使用 admin123。</p>
      <el-input v-model="importCsv" type="textarea" :rows="8" />
      <template #footer>
        <el-button @click="importOpen = false">取消</el-button>
        <el-button type="primary" :loading="importing" @click="importUsers">导入</el-button>
      </template>
    </el-dialog>

    <el-dialog class="admin-dialog" v-model="passwordOpen" title="重置密码" width="420px">
      <p>用户 {{ passwordForm.username }}。留空则使用参数 sys.user.initPassword。</p>
      <el-input v-model="passwordForm.password" type="password" show-password placeholder="新密码" />
      <el-alert v-if="actionError" style="margin-top: 12px;" :title="actionError" type="error" show-icon :closable="false" />
      <template #footer>
        <el-button @click="passwordOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="resetPassword">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
