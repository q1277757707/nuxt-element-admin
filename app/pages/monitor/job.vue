<script setup lang="ts">
import { ElMessage } from 'element-plus'

interface JobRow {
  jobId: number
  name: string
  payload: string
  status: number
  attempts: number
  errorMsg: string
  createTime: string
  finishTime: string
}

const statusText: Record<number, string> = { 0: '等待', 1: '执行中', 2: '成功', 3: '失败' }
useHead({ title: '任务队列' })
const page = ref(1)
const { data, pending, error, refresh } = await useApiFetch<{ rows: JobRow[], total: number }>('/api/monitor/job', {
  query: computed(() => ({ page: page.value, pageSize: 10 })),
})

async function retry(row: JobRow | Record<string, any>) {
  try {
    await apiPost(`/api/monitor/job/${row.jobId}/retry`)
    ElMessage.success('已重新执行')
    await refresh()
  }
  catch (reason) {
    notifyError(reason)
  }
}
</script>

<template>
  <div>
    <AdminPageHeader title="任务队列" subtitle="定时任务会把工作丢进队列，由服务进程逐条执行。" />
    <el-card shadow="never">
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
        <el-table-column prop="name" label="任务" width="140" />
        <el-table-column prop="payload" label="参数" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 3 ? 'danger' : row.status === 2 ? 'success' : 'info'">{{ statusText[row.status] || row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="errorMsg" label="错误" />
        <el-table-column prop="createTime" label="创建时间" width="180" />
        <el-table-column label="操作" width="100">
          <template #default="{ row }">
            <el-button v-if="row.status === 3" link type="primary" @click="retry(row)">重试</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
      </div>
    </el-card>
  </div>
</template>
