<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: '登录' })

const username = ref('admin')
const password = ref('')
const loading = ref(false)
const settingUp = ref(false)
const message = ref('')

const canSetup = computed(() => /ECONNREFUSED|doesn't exist|Unknown database|ER_NO_SUCH_TABLE|失败/i.test(message.value))
const messageType = computed(() => message.value.includes('已初始化') ? 'success' : 'error')

async function login() {
  loading.value = true
  message.value = ''
  try {
    await apiPost('/api/auth/login', { username: username.value, password: password.value })
    await navigateTo('/')
  }
  catch (error) {
    message.value = errorText(error)
  }
  finally {
    loading.value = false
  }
}

async function setup() {
  settingUp.value = true
  message.value = ''
  try {
    await apiPost('/api/setup')
    message.value = '数据库已初始化，请使用 admin / admin123 登录'
  }
  catch (error) {
    message.value = errorText(error)
  }
  finally {
    settingUp.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-panel">
      <div class="login-brand">
        <span class="logo-mark">管</span>
        <h1>系统管理</h1>
        <p>用户、部门、权限和日志放在同一套后台里。</p>
      </div>
      <el-card class="login-card" shadow="never">
        <h2>登录</h2>
        <p class="login-hint">使用管理员或部门经理账号进入工作台。</p>
        <el-form label-position="top" @submit.prevent="login">
          <el-form-item label="用户名">
            <el-input v-model="username" size="large" autocomplete="username" />
          </el-form-item>
          <el-form-item label="密码">
            <el-input v-model="password" size="large" type="password" show-password autocomplete="current-password" placeholder="初始密码 admin123" @keyup.enter="login" />
          </el-form-item>
          <el-button type="primary" size="large" style="width: 100%;" :loading="loading" @click="login">登录</el-button>
        </el-form>
        <p class="login-hint">管理员 admin，部门经理 manager，初始密码都是 admin123。</p>
        <el-alert v-if="message" style="margin-top: 16px;" :title="message" :type="messageType" show-icon :closable="false" />
        <el-button v-if="canSetup" style="margin-top: 12px; width: 100%;" :loading="settingUp" @click="setup">初始化数据库</el-button>
      </el-card>
    </section>
  </main>
</template>
