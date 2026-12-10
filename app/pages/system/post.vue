<script setup lang="ts">
import type { PageResult, Post } from '@@/shared/types/system'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

useHead({ title: '岗位管理' })
const { can } = useCan()
const filters = reactive({ page: 1, postName: '', postCode: '', status: '' })
const draft = reactive({ postName: '', postCode: '', status: '' })
const { data, pending, error, refresh } = await useApiFetch<PageResult<Post>>('/api/system/post', {
  query: computed(() => ({
    page: filters.page,
    pageSize: 10,
    postName: filters.postName || undefined,
    postCode: filters.postCode || undefined,
    status: filters.status || undefined,
  })),
})
const editorOpen = ref(false)
const saving = ref(false)
const actionError = ref('')
const form = reactive({ postId: 0, postCode: '', postName: '', postSort: 0, status: 0, remark: '' })
const editorRef = ref<FormInstance>()
const rules: FormRules = {
  postCode: [requiredRule('岗位编码')],
  postName: [requiredRule('岗位名称')],
}

function search() {
  Object.assign(filters, draft, { page: 1 })
}
function openCreate() {
  Object.assign(form, { postId: 0, postCode: '', postName: '', postSort: 0, status: 0, remark: '' })
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
function openEdit(row: Post | Record<string, any>) {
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
    await apiSave('/api/system/post', { ...form }, 'postId')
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
async function remove(row: Post | Record<string, any>) {
  if (!await confirmAction(`删除岗位 ${row.postName}？`)) return
  try {
    await apiDelete(`/api/system/post/${row.postId}`)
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
    <AdminPageHeader title="岗位管理" subtitle="维护岗位编码、排序与启用状态。">
      <el-button v-if="can('system:post:add')" type="primary" @click="openCreate">新增岗位</el-button>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-form inline @submit.prevent="search">
        <el-form-item label="岗位名称"><el-input v-model="draft.postName" clearable @keyup.enter="search" /></el-form-item>
        <el-form-item label="岗位编码"><el-input v-model="draft.postCode" clearable @keyup.enter="search" /></el-form-item>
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
        <el-table-column prop="postCode" label="编码" />
        <el-table-column prop="postName" label="名称" />
        <el-table-column prop="postSort" label="排序" width="80" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'info' : 'success'">{{ row.status === 1 ? '停用' : '正常' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" />
        <el-table-column label="操作" width="140">
          <template #default="{ row }">
            <el-button v-if="can('system:post:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="can('system:post:remove')" link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="filters.page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
      </div>
    </el-card>
    <el-dialog class="admin-dialog" v-model="editorOpen" :title="form.postId ? '编辑岗位' : '新增岗位'" width="520px">
      <el-form ref="editorRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item label="编码" prop="postCode"><el-input v-model="form.postCode" /></el-form-item>
        <el-form-item label="名称" prop="postName"><el-input v-model="form.postName" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="form.postSort" :min="0" /></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status"><el-radio :value="0">正常</el-radio><el-radio :value="1">停用</el-radio></el-radio-group>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
        <el-alert v-if="actionError" :title="actionError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="editorOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
