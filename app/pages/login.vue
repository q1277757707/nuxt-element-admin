<script setup lang="ts">
import { type FormInstance, type FormRules } from 'element-plus'

definePageMeta({ layout: false })
useHead({ title: '登录' })

const loginForm = reactive({ username: 'admin', password: '' })
const loginRef = ref<FormInstance>()
const loginRules: FormRules = {
  username: [requiredRule('用户名')],
  password: [requiredRule('密码')],
}
const loading = ref(false)
const settingUp = ref(false)
const message = ref('')

const canSetup = computed(() => /ECONNREFUSED|doesn't exist|Unknown database|ER_NO_SUCH_TABLE|失败/i.test(message.value))
const messageType = computed(() => message.value.includes('已初始化') ? 'success' : 'error')

async function login() {
  if (!await validateForm(loginRef.value)) return
  loading.value = true
  message.value = ''
  try {
    await apiPost('/api/auth/login', { username: loginForm.username, password: loginForm.password })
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
        <div class="login-brand__mark">
          <span class="logo-mark">管</span>
          <span>后台管理</span>
        </div>
        <div class="login-brand__copy">
          <h1>系统管理</h1>
          <p>账号、组织、权限和日志，在同一套后台里维护。</p>
        </div>
        <ul class="login-points">
          <li>用户、角色与菜单权限</li>
          <li>部门、岗位与数据范围</li>
          <li>登录记录与操作日志</li>
        </ul>
      </div>
      <div class="login-card">
        <h2>登录</h2>
        <p class="login-lead">使用已开通的账号进入工作台。</p>
        <el-form ref="loginRef" :model="loginForm" :rules="loginRules" label-position="top" @submit.prevent="login">
          <el-form-item label="用户名" prop="username">
            <el-input v-model="loginForm.username" size="large" autocomplete="username" placeholder="请输入用户名" />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input v-model="loginForm.password" size="large" type="password" show-password autocomplete="current-password" placeholder="请输入密码" @keyup.enter="login" />
          </el-form-item>
          <el-button class="login-submit" type="primary" size="large" :loading="loading" @click="login">进入系统</el-button>
        </el-form>
        <div class="login-account">
          <span>管理员 admin</span>
          <span>部门经理 manager</span>
          <span>初始密码 admin123</span>
        </div>
        <el-alert v-if="message" :title="message" :type="messageType" show-icon :closable="false" />
        <el-button v-if="canSetup" class="login-setup" :loading="settingUp" @click="setup">初始化数据库</el-button>
      </div>
    </section>
  </main>
</template>
