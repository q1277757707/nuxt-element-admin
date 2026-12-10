<script setup lang="ts">
import type { Dept } from '@@/shared/types/system'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { rowsToTree, treeOptions, type TreeItem } from '@@/shared/utils/tree'

useHead({ title: '部门管理' })
const { can, currentUser } = useCan()
const name = ref('')
const keyword = ref('')
const { data, pending, error, refresh } = await useApiFetch<{ rows: Dept[] }>('/api/system/dept', {
  query: computed(() => ({ deptName: keyword.value || undefined })),
})
const tree = computed(() => rowsToTree(data.value?.rows || [], 'deptId', 'parentId', 'deptName'))
const tableTree = computed(() => tree.value.map(function mapNode(node: TreeItem<Dept>): Dept & { id: number, children: Array<Dept & { id: number }> } {
  return { ...node.raw, id: node.id, children: node.children.map(mapNode) }
}))
const editorOpen = ref(false)
const saving = ref(false)
const actionError = ref('')
const form = reactive({ deptId: 0, parentId: 0, deptName: '', orderNum: 0, leader: '', phone: '', status: 0 })
const editorRef = ref<FormInstance>()
const rules: FormRules = { deptName: [requiredRule('部门名称')] }

const parentOptions = computed(() => {
  const blocked = new Set<number>()
  if (form.deptId) {
    const walk = (nodes: TreeItem<Dept>[]) => {
      for (const node of nodes) {
        if (node.id === form.deptId || blocked.has(node.parentId)) blocked.add(node.id)
        walk(node.children)
      }
    }
    walk(tree.value)
  }
  return treeOptions(tree.value).filter(item => !blocked.has(item.id))
})

function openCreate(parentId = 0) {
  Object.assign(form, { deptId: 0, parentId, deptName: '', orderNum: 0, leader: '', phone: '', status: 0 })
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
function openEdit(row: (Dept & { id: number }) | Record<string, any>) {
  Object.assign(form, { deptId: row.deptId, parentId: row.parentId, deptName: row.deptName, orderNum: row.orderNum, leader: row.leader, phone: row.phone, status: row.status })
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
async function save() {
  if (!await validateForm(editorRef.value)) return
  saving.value = true
  actionError.value = ''
  try {
    await apiSave('/api/system/dept', { ...form }, 'deptId')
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
async function remove(id: number) {
  if (!await confirmAction('删除这个部门？')) return
  try {
    await apiDelete(`/api/system/dept/${id}`)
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
    <AdminPageHeader title="部门管理" subtitle="以树形结构维护组织架构与上下级关系。">
      <el-button v-if="can('system:dept:add')" type="primary" @click="openCreate(0)">新增部门</el-button>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-form inline @submit.prevent="keyword = name">
        <el-form-item label="部门名称"><el-input v-model="name" clearable @keyup.enter="keyword = name" /></el-form-item>
        <el-form-item><el-button type="primary" @click="keyword = name">查询</el-button></el-form-item>
      </el-form>
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="tableTree" row-key="id" default-expand-all stripe :tree-props="{ children: 'children' }">
        <el-table-column prop="deptName" label="部门" min-width="220" />
        <el-table-column prop="orderNum" label="排序" width="80" />
        <el-table-column prop="leader" label="负责人" />
        <el-table-column prop="phone" label="电话" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'info' : 'success'">{{ row.status === 1 ? '停用' : '正常' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220">
          <template #default="{ row }">
            <el-button v-if="can('system:dept:add')" link type="primary" @click="openCreate(row.id)">新增下级</el-button>
            <el-button v-if="can('system:dept:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="can('system:dept:remove')" link type="danger" @click="remove(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog class="admin-dialog" v-model="editorOpen" :title="form.deptId ? '编辑部门' : '新增部门'" width="560px">
      <el-form ref="editorRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="上级部门">
          <el-select v-model="form.parentId" style="width: 100%;">
            <el-option v-if="currentUser?.admin" label="顶级机构" :value="0" />
            <el-option v-for="item in parentOptions" :key="item.id" :label="item.label" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="部门名称" prop="deptName"><el-input v-model="form.deptName" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="form.orderNum" :min="0" /></el-form-item>
        <el-form-item label="负责人"><el-input v-model="form.leader" /></el-form-item>
        <el-form-item label="电话"><el-input v-model="form.phone" /></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="0">正常</el-radio>
            <el-radio :value="1">停用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-alert v-if="actionError" :title="actionError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="editorOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
