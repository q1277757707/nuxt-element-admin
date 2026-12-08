<script setup lang="ts">
import type { LoginLog, PageResult } from '@@/shared/types/system'

useHead({ title: '登录日志' })
const filters = reactive({ page: 1, username: '', status: '' })
const draft = reactive({ username: '', status: '' })
const { data, pending, error } = await useApiFetch<PageResult<LoginLog>>('/api/monitor/login-log', {
  query: computed(() => ({
    page: filters.page,
    pageSize: 10,
    username: filters.username || undefined,
    status: filters.status || undefined,
  })),
})
function search() {
  Object.assign(filters, draft, { page: 1 })
}
</script>

<template>
  <div>
    <AdminPageHeader title="登录日志" subtitle="查看账号登录成功与失败记录。" />
    <el-card shadow="never">
      <el-form inline @submit.prevent="search">
        <el-form-item label="用户名"><el-input v-model="draft.username" clearable @keyup.enter="search" /></el-form-item>
        <el-form-item label="结果">
          <el-select v-model="draft.status" clearable placeholder="全部" style="width: 120px;">
            <el-option label="成功" value="0" />
            <el-option label="失败" value="1" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button type="primary" @click="search">查询</el-button></el-form-item>
      </el-form>
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
        <el-table-column prop="username" label="用户名" />
        <el-table-column prop="ipaddr" label="地址" />
        <el-table-column label="结果" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'danger' : 'success'">{{ row.status === 1 ? '失败' : '成功' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="msg" label="说明" />
        <el-table-column prop="loginTime" label="时间" min-width="160" />
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="filters.page" background layout="total, prev, pager, next" :page-size="10" :total="data?.total || 0" />
      </div>
    </el-card>
  </div>
</template>
