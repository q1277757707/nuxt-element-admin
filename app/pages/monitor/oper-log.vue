<script setup lang="ts">
import type { OperLog, PageResult } from '@@/shared/types/system'

useHead({ title: '操作日志' })
const filters = reactive({ page: 1, title: '', operName: '', status: '' })
const draft = reactive({ title: '', operName: '', status: '' })
const { data, pending, error } = await useApiFetch<PageResult<OperLog>>('/api/monitor/oper-log', {
  query: computed(() => ({
    page: filters.page,
    pageSize: 10,
    title: filters.title || undefined,
    operName: filters.operName || undefined,
    status: filters.status || undefined,
  })),
})
const current = ref<OperLog | null>(null)
function showDetail(row: Record<string, any>) {
  current.value = row as OperLog
}
function search() {
  Object.assign(filters, draft, { page: 1 })
}
</script>

<template>
  <div>
    <AdminPageHeader title="操作日志" subtitle="追踪后台操作记录，便于审计与问题排查。" />
    <el-card shadow="never">
      <el-form inline @submit.prevent="search">
        <el-form-item label="模块"><el-input v-model="draft.title" clearable @keyup.enter="search" /></el-form-item>
        <el-form-item label="操作人"><el-input v-model="draft.operName" clearable @keyup.enter="search" /></el-form-item>
        <el-form-item label="结果">
          <el-select v-model="draft.status" clearable placeholder="全部" style="width: 120px;">
            <el-option label="成功" value="0" />
            <el-option label="异常" value="1" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button type="primary" @click="search">查询</el-button></el-form-item>
      </el-form>
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
        <el-table-column prop="title" label="模块" />
        <el-table-column prop="businessName" label="类型" width="90" />
        <el-table-column prop="operName" label="操作人" />
        <el-table-column prop="operIp" label="地址" />
        <el-table-column label="结果" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'danger' : 'success'">{{ row.status === 1 ? '异常' : '成功' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="costTime" label="耗时(ms)" width="100" />
        <el-table-column prop="operTime" label="时间" min-width="160" />
        <el-table-column label="操作" width="80">
          <template #default="{ row }">
            <el-button link type="primary" @click="showDetail(row)">详情</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="filters.page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
      </div>
    </el-card>
    <el-dialog class="admin-dialog" :model-value="!!current" title="操作详情" width="680px" @close="current = null">
      <template v-if="current">
        <p>{{ current.method }} {{ current.operUrl }}</p>
        <el-alert v-if="current.errorMsg" :title="current.errorMsg" type="error" show-icon :closable="false" />
        <p>请求参数</p>
        <el-input :model-value="current.operParam" type="textarea" :rows="6" readonly />
        <p>返回结果</p>
        <el-input :model-value="current.jsonResult" type="textarea" :rows="6" readonly />
      </template>
    </el-dialog>
  </div>
</template>
