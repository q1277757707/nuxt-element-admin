<script setup lang="ts">
import type { PageResult, SysConfig } from '@@/shared/types/system'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

useHead({ title: '参数管理' })
const { can } = useCan()
const filters = reactive({ page: 1, configName: '', configKey: '' })
const draft = reactive({ configName: '', configKey: '' })
const { data, pending, error, refresh } = await useApiFetch<PageResult<SysConfig>>('/api/system/config', {
  query: computed(() => ({
    page: filters.page,
    pageSize: 10,
    configName: filters.configName || undefined,
    configKey: filters.configKey || undefined,
  })),
})
const editorOpen = ref(false)
const saving = ref(false)
const actionError = ref('')
const form = reactive({ configId: 0, configName: '', configKey: '', configValue: '', remark: '' })
const editorRef = ref<FormInstance>()
const rules: FormRules = {
  configName: [requiredRule('参数名称')],
  configKey: [requiredRule('参数键名')],
  configValue: [requiredRule('参数键值')],
}

function search() {
  Object.assign(filters, draft, { page: 1 })
}
function openCreate() {
  Object.assign(form, { configId: 0, configName: '', configKey: '', configValue: '', remark: '' })
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
function openEdit(row: SysConfig | Record<string, any>) {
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
    await apiSave('/api/system/config', { ...form }, 'configId')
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
async function remove(row: SysConfig | Record<string, any>) {
  if (!await confirmAction(`删除参数 ${row.configKey}？`)) return
  try {
    await apiDelete(`/api/system/config/${row.configId}`)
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
    <AdminPageHeader title="参数管理" subtitle="集中维护系统运行参数与默认配置。">
      <el-button v-if="can('system:config:add')" type="primary" @click="openCreate">新增参数</el-button>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-form inline @submit.prevent="search">
        <el-form-item label="参数名称"><el-input v-model="draft.configName" clearable @keyup.enter="search" /></el-form-item>
        <el-form-item label="参数键名"><el-input v-model="draft.configKey" clearable @keyup.enter="search" /></el-form-item>
        <el-form-item><el-button type="primary" @click="search">查询</el-button></el-form-item>
      </el-form>
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
        <el-table-column prop="configName" label="名称" />
        <el-table-column prop="configKey" label="键名" />
        <el-table-column prop="configValue" label="键值" />
        <el-table-column prop="remark" label="备注" />
        <el-table-column label="操作" width="140">
          <template #default="{ row }">
            <el-button v-if="can('system:config:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="can('system:config:remove')" link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="filters.page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
      </div>
    </el-card>
    <el-dialog class="admin-dialog" v-model="editorOpen" :title="form.configId ? '编辑参数' : '新增参数'" width="520px">
      <el-form ref="editorRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item label="名称" prop="configName"><el-input v-model="form.configName" /></el-form-item>
        <el-form-item label="键名" prop="configKey"><el-input v-model="form.configKey" /></el-form-item>
        <el-form-item label="键值" prop="configValue"><el-input v-model="form.configValue" /></el-form-item>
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
