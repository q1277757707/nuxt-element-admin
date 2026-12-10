<script setup lang="ts">
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

useHead({ title: '客户资料' })
const { can } = useCan()
const filters = reactive({ page: 1, title: '' })
const draft = reactive({ title: '' })
const { data, pending, error, refresh } = await useApiFetch<{ rows: Record<string, any>[], total: number }>('/api/gen/biz_khzl', {
  query: computed(() => ({
    page: filters.page,
    pageSize: 10,
    title: filters.title || undefined,
  })),
})
const editorOpen = ref(false)
const saving = ref(false)
const actionError = ref('')
const form = reactive({ id: 0, title: '', fczh: '', xmmc: '' })
const editorRef = ref<FormInstance>()
const rules: FormRules = {
  title: [{ required: true, message: '请填写标题', trigger: 'blur' }],
  fczh: [{ required: true, message: '请填写房产证号', trigger: 'blur' }],
  xmmc: [{ required: true, message: '请填写项目名称', trigger: 'blur' }],
}


function search() {
  filters.title = draft.title
  filters.page = 1
}
function openCreate() {
  Object.assign(form, { id: 0, title: '', fczh: '', xmmc: '' })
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
    await apiSave('/api/gen/biz_khzl', { ...form }, 'id')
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
    await apiDelete(`/api/gen/biz_khzl/${row.id}`)
    ElMessage.success('已删除')
    await refresh()
  }
  catch (reason) {
    notifyError(reason)
  }
}
async function exportRows() {
  const result = await apiGet<{ filename: string, csv: string }>('/api/gen/biz_khzl/export', { page: 1, pageSize: 100 })
  const blob = new Blob([result.csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = result.filename
  link.click()
  URL.revokeObjectURL(url)
}

</script>

<template>
  <div>
    <AdminPageHeader title="客户资料" subtitle="维护 biz_khzl。">
      <el-button v-if="can('gen:biz_khzl:export')" @click="exportRows">导出</el-button>
      
      <el-button v-if="can('gen:biz_khzl:add')" type="primary" @click="openCreate">新增</el-button>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-form v-if="true" inline @submit.prevent="search">
        <el-form-item label="标题"><el-input v-model="draft.title" clearable @keyup.enter="search" /></el-form-item>
        <el-form-item><el-button type="primary" @click="search">查询</el-button></el-form-item>
      </el-form>
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
        <el-table-column prop="title" label="标题" />
        <el-table-column prop="fczh" label="房产证号" />
        <el-table-column prop="xmmc" label="项目名称" />
        <el-table-column prop="createTime" label="创建时间" width="180" />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button v-if="can('gen:biz_khzl:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="can('gen:biz_khzl:remove')" link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="filters.page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
      </div>
    </el-card>
    <el-dialog class="admin-dialog" v-model="editorOpen" :title="form.id ? '编辑' : '新增'" width="640px">
      <el-form ref="editorRef" :model="form" :rules="rules" label-width="96px">
        <el-form-item label="标题" prop="title"><el-input v-model="form.title" /></el-form-item>
        <el-form-item label="房产证号" prop="fczh"><el-input v-model="form.fczh" /></el-form-item>
        <el-form-item label="项目名称" prop="xmmc"><el-input v-model="form.xmmc" /></el-form-item>
        <el-alert v-if="actionError" :title="actionError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="editorOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
    
  </div>
</template>
