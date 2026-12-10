<script setup lang="ts">
import { ElMessage } from 'element-plus'

interface FileRow {
  fileId: number
  fileName: string
  mime: string
  size: number
  createTime: string
}

useHead({ title: '文件管理' })
const { can } = useCan()
const page = ref(1)
const { data, pending, error, refresh } = await useApiFetch<{ rows: FileRow[], total: number, storage: string }>('/api/system/file', {
  query: computed(() => ({ page: page.value, pageSize: 10 })),
})

function sizeText(size: number) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

async function upload(option: { file: File }) {
  const body = new FormData()
  body.append('file', option.file)
  try {
    await apiFetch('/api/system/file', { method: 'POST', body })
    ElMessage.success('上传成功')
    await refresh()
  }
  catch (reason) {
    notifyError(reason)
  }
}

async function remove(row: FileRow | Record<string, any>) {
  if (!await confirmAction(`删除文件 ${row.fileName}？`)) return
  try {
    await apiDelete(`/api/system/file/${row.fileId}`)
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
    <AdminPageHeader :title="'文件管理'" :subtitle="data?.storage === 's3' ? '新文件写入 S3/MinIO，单文件不超过 5MB。' : '文件保存在服务器 storage/uploads，单文件不超过 5MB。'">
      <el-upload :show-file-list="false" :http-request="upload">
        <el-button type="primary">上传文件</el-button>
      </el-upload>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
        <el-table-column prop="fileName" label="文件名" />
        <el-table-column prop="mime" label="类型" width="180" />
        <el-table-column label="大小" width="120">
          <template #default="{ row }">{{ sizeText(row.size) }}</template>
        </el-table-column>
        <el-table-column prop="createTime" label="上传时间" width="180" />
        <el-table-column label="操作" width="160">
          <template #default="{ row }">
            <el-link type="primary" :href="`/api/system/file/${row.fileId}/raw`" target="_blank">下载</el-link>
            <el-button v-if="can('system:file:remove')" link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
      </div>
    </el-card>
  </div>
</template>
