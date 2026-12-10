<script setup lang="ts">
import type { Menu } from '@@/shared/types/system'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { rowsToTree, treeOptions, type TreeItem } from '@@/shared/utils/tree'

const typeName: Record<string, string> = { M: '目录', C: '菜单', F: '按钮' }
const typeTag: Record<string, 'primary' | 'success' | 'warning'> = { M: 'primary', C: 'success', F: 'warning' }
useHead({ title: '菜单管理' })
const { can } = useCan()
const { data, pending, error, refresh } = await useApiFetch<{ rows: Menu[] }>('/api/system/menu')
const tree = computed(() => rowsToTree(data.value?.rows || [], 'menuId', 'parentId', 'menuName'))
const tableTree = computed(() => tree.value.map(function mapNode(node: TreeItem<Menu>): Menu & { id: number, children: Array<Menu & { id: number }> } {
  return { ...node.raw, id: node.id, children: node.children.map(mapNode) }
}))
const editorOpen = ref(false)
const saving = ref(false)
const actionError = ref('')
const form = reactive({ menuId: 0, parentId: 0, menuName: '', menuType: 'C', path: '', perms: '', icon: '', orderNum: 0, visible: 1, status: 0 })
const editorRef = ref<FormInstance>()
const rules = computed<FormRules>(() => ({
  menuName: [requiredRule('菜单名称')],
  path: form.menuType === 'C' ? [requiredRule('路由')] : [],
  perms: form.menuType === 'F' ? [requiredRule('权限标识')] : [],
}))
const parentOptions = computed(() => treeOptions(tree.value).filter(item => item.id !== form.menuId))

function openCreate(parentId = 0, menuType = 'C') {
  Object.assign(form, { menuId: 0, parentId, menuName: '', menuType, path: '', perms: '', icon: '', orderNum: 0, visible: 1, status: 0 })
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
function openEdit(row: Menu | Record<string, any>) {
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
    await apiSave('/api/system/menu', { ...form }, 'menuId')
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
async function remove(id: number) {
  if (!await confirmAction('删除这个菜单？')) return
  try {
    await apiDelete(`/api/system/menu/${id}`)
    ElMessage.success('已删除')
    await refresh()
    await refreshNuxtData('auth-menus')
  }
  catch (reason) {
    notifyError(reason)
  }
}
</script>

<template>
  <div>
    <AdminPageHeader title="菜单管理" subtitle="配置导航目录、路由地址与按钮权限。">
      <el-button v-if="can('system:menu:add')" type="primary" @click="openCreate()">新增菜单</el-button>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="tableTree" row-key="id" default-expand-all stripe :tree-props="{ children: 'children' }">
        <el-table-column prop="menuName" label="名称" min-width="180" />
        <el-table-column label="类型" width="90">
          <template #default="{ row }">
            <el-tag :type="typeTag[row.menuType]">{{ typeName[row.menuType] }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="path" label="路由" min-width="160" />
        <el-table-column prop="perms" label="权限标识" min-width="180" />
        <el-table-column prop="orderNum" label="排序" width="80" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'info' : 'success'">{{ row.status === 1 ? '停用' : '正常' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220">
          <template #default="{ row }">
            <el-button v-if="can('system:menu:add') && row.menuType !== 'F'" link type="primary" @click="openCreate(row.id, row.menuType === 'M' ? 'C' : 'F')">新增下级</el-button>
            <el-button v-if="can('system:menu:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="can('system:menu:remove')" link type="danger" @click="remove(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
    <el-dialog class="admin-dialog" v-model="editorOpen" :title="form.menuId ? '编辑菜单' : '新增菜单'" width="560px">
      <el-form ref="editorRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="上级">
          <el-select v-model="form.parentId" style="width: 100%;">
            <el-option label="顶级" :value="0" />
            <el-option v-for="item in parentOptions" :key="item.id" :label="item.label" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="类型">
          <el-radio-group v-model="form.menuType">
            <el-radio value="M">目录</el-radio>
            <el-radio value="C">菜单</el-radio>
            <el-radio value="F">按钮</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="名称" prop="menuName"><el-input v-model="form.menuName" /></el-form-item>
        <el-form-item v-if="form.menuType !== 'F'" label="路由" prop="path"><el-input v-model="form.path" placeholder="/system/user" /></el-form-item>
        <el-form-item v-if="form.menuType !== 'M'" label="权限标识" prop="perms"><el-input v-model="form.perms" placeholder="system:user:add" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="form.orderNum" :min="0" /></el-form-item>
        <el-form-item label="显示">
          <el-radio-group v-model="form.visible"><el-radio :value="1">显示</el-radio><el-radio :value="0">隐藏</el-radio></el-radio-group>
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status"><el-radio :value="0">正常</el-radio><el-radio :value="1">停用</el-radio></el-radio-group>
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
