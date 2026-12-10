<script setup lang="ts">
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

interface NoticeRow {
  noticeId: number
  title: string
  content: string
  status: number
  createBy: string
  createTime: string
}

useHead({ title: '通知公告' })
const { can } = useCan()
const filters = reactive({ page: 1, title: '' })
const draft = reactive({ title: '' })
const { data, pending, error, refresh } = await useApiFetch<{ rows: NoticeRow[], total: number }>('/api/system/notice', {
  query: computed(() => ({ page: filters.page, pageSize: 10, title: filters.title || undefined })),
})
const editorOpen = ref(false)
const saving = ref(false)
const actionError = ref('')
const form = reactive({ noticeId: 0, title: '', content: '', status: 0 })
const editorRef = ref<FormInstance>()
const rules: FormRules = { title: [requiredRule('标题')] }

function search() {
  filters.title = draft.title
  filters.page = 1
}
function openCreate() {
  Object.assign(form, { noticeId: 0, title: '', content: '', status: 0 })
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
function openEdit(row: NoticeRow | Record<string, any>) {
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
    await apiSave('/api/system/notice', { ...form }, 'noticeId')
    editorOpen.value = false
    ElMessage.success('保存成功')
    await refresh()
    await refreshNuxtData('notice-inbox')
  }
  catch (reason) {
    actionError.value = errorText(reason)
  }
  finally {
    saving.value = false
  }
}
async function remove(row: NoticeRow | Record<string, any>) {
  if (!await confirmAction(`删除公告 ${row.title}？`)) return
  try {
    await apiDelete(`/api/system/notice/${row.noticeId}`)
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
    <AdminPageHeader title="通知公告" subtitle="发布后会出现在顶栏提醒里，所有登录用户都能看到正常状态的公告。">
      <el-button v-if="can('system:notice:add')" type="primary" @click="openCreate">新增公告</el-button>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-form inline @submit.prevent="search">
        <el-form-item label="标题"><el-input v-model="draft.title" clearable @keyup.enter="search" /></el-form-item>
        <el-form-item><el-button type="primary" @click="search">查询</el-button></el-form-item>
      </el-form>
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
        <el-table-column prop="title" label="标题" />
        <el-table-column prop="createBy" label="发布人" width="120" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'info' : 'success'">{{ row.status === 1 ? '关闭' : '正常' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createTime" label="时间" width="180" />
        <el-table-column label="操作" width="140">
          <template #default="{ row }">
            <el-button v-if="can('system:notice:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="can('system:notice:remove')" link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="filters.page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
      </div>
    </el-card>
    <el-dialog class="admin-dialog" v-model="editorOpen" :title="form.noticeId ? '编辑公告' : '新增公告'" width="560px">
      <el-form ref="editorRef" :model="form" :rules="rules" label-width="72px">
        <el-form-item label="标题" prop="title"><el-input v-model="form.title" maxlength="100" /></el-form-item>
        <el-form-item label="内容"><el-input v-model="form.content" type="textarea" :rows="5" maxlength="2000" show-word-limit /></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="0">正常</el-radio>
            <el-radio :value="1">关闭</el-radio>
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
