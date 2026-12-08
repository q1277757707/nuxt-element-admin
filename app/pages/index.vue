<script setup lang="ts">
import type { DashboardStats } from '@@/shared/types/system'

useHead({ title: '首页' })

const { currentUser } = useCan()
const { data, error, pending } = await useApiFetch<DashboardStats>('/api/system/dashboard')

const welcome = computed(() => {
  const hour = new Date().getHours()
  if (hour < 12) return '早上好'
  if (hour < 18) return '下午好'
  return '晚上好'
})

const stats = computed(() => [
  { label: '用户', value: data.value?.userCount || 0, tone: 'blue' },
  { label: '部门', value: data.value?.deptCount || 0, tone: 'teal' },
  { label: '角色', value: data.value?.roleCount || 0, tone: 'violet' },
  { label: '今日异常操作', value: data.value?.operErrorCount || 0, tone: 'amber' },
  { label: '今日登录失败', value: data.value?.loginFailCount || 0, tone: 'rose' },
])
</script>

<template>
  <div v-loading="pending">
    <AdminPageHeader class="dash-welcome" :title="`${welcome}，${currentUser?.nickname || '管理员'}`" subtitle="在这里查看用户规模、组织结构和最近的系统动态。" />
    <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
    <template v-else>
      <div class="stat-grid">
        <el-card v-for="item in stats" :key="item.label" class="stat-card" :class="`tone-${item.tone}`" shadow="never">
          <span class="stat-label">{{ item.label }}</span>
          <strong class="stat-value">{{ item.value }}</strong>
        </el-card>
      </div>
      <div class="dash-panels">
        <div>
          <el-card shadow="never">
            <template #header>最近操作</template>
            <el-empty v-if="!data?.operations.length" description="暂无操作日志，或当前账号没有查看权限" />
            <el-table v-else :data="data?.operations" stripe>
              <el-table-column prop="title" label="模块" />
              <el-table-column prop="operName" label="操作人" />
              <el-table-column label="结果" width="90">
                <template #default="{ row }">
                  <el-tag :type="row.status === 1 ? 'danger' : 'success'">{{ row.status === 1 ? '异常' : '成功' }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="operTime" label="时间" min-width="160" />
            </el-table>
          </el-card>
        </div>
        <div>
          <el-card shadow="never">
            <template #header>最近登录</template>
            <el-empty v-if="!data?.logins.length" description="暂无登录日志，或当前账号没有查看权限" />
            <el-table v-else :data="data?.logins" stripe>
              <el-table-column prop="username" label="用户" />
              <el-table-column label="结果" width="90">
                <template #default="{ row }">
                  <el-tag :type="row.status === 1 ? 'danger' : 'success'">{{ row.status === 1 ? '失败' : '成功' }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="msg" label="说明" />
              <el-table-column prop="loginTime" label="时间" min-width="160" />
            </el-table>
          </el-card>
        </div>
      </div>
    </template>
  </div>
</template>
