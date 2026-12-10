<script setup lang="ts">
import { ElMessage } from 'element-plus'

interface OnlineRow {
  token: string
  username: string
  nickname: string
  loginIp: string
  loginTime: string
  expireTime: string
}

useHead({ title: '在线用户' })
const { can } = useCan()
const { data, pending, error, refresh } = await useApiFetch<{ rows: OnlineRow[] }>('/api/monitor/online')

async function kick(row: OnlineRow | Record<string, any>) {
  if (!await confirmAction(`强制下线 ${row.username}？`)) return
  try {
    await apiPost('/api/monitor/online/kick', { token: row.token })
    ElMessage.success('已下线')
    await refresh()
  }
  catch (reason) {
    notifyError(reason)
  }
}
</script>

<template>
  <div>
    <AdminPageHeader title="在线用户" subtitle="当前未过期的登录会话，可强制使某个会话失效。" />
    <el-card shadow="never">
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
        <el-table-column prop="username" label="用户名" />
        <el-table-column prop="nickname" label="昵称" />
        <el-table-column prop="loginIp" label="登录 IP" />
        <el-table-column prop="loginTime" label="登录时间" width="180" />
        <el-table-column prop="expireTime" label="过期时间" width="180" />
        <el-table-column label="操作" width="120">
          <template #default="{ row }">
            <el-button v-if="can('monitor:online:forceLogout')" link type="danger" @click="kick(row)">强制下线</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>
