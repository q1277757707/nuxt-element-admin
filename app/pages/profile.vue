<script setup lang="ts">
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

interface Profile {
  userId: number
  username: string
  nickname: string
  email: string
  phone: string
  sex: number
  remark: string
  deptName: string
  createTime: string
}

useHead({ title: '个人资料' })

const { currentUser } = useCan()
const { data, pending, error, refresh } = await useApiFetch<Profile>('/api/auth/profile', { key: 'auth-profile' })

const profileForm = reactive({
  nickname: '',
  email: '',
  phone: '',
  sex: 0,
  remark: '',
})
const passwordForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const savingProfile = ref(false)
const savingPassword = ref(false)
const profileError = ref('')
const passwordError = ref('')
const profileRef = ref<FormInstance>()
const passwordRef = ref<FormInstance>()
const profileRules: FormRules = { nickname: [requiredRule('昵称')] }
const passwordRules: FormRules = {
  oldPassword: [requiredRule('原密码')],
  newPassword: [requiredRule('新密码')],
  confirmPassword: [
    requiredRule('确认密码'),
    {
      validator: (_rule, value, callback) => {
        if (value !== passwordForm.newPassword) callback(new Error('两次输入的新密码不一致'))
        else callback()
      },
      trigger: 'blur',
    },
  ],
}

watch(data, (value) => {
  if (!value) return
  Object.assign(profileForm, {
    nickname: value.nickname,
    email: value.email,
    phone: value.phone,
    sex: value.sex,
    remark: value.remark,
  })
}, { immediate: true })

async function saveProfile() {
  if (!await validateForm(profileRef.value)) return
  savingProfile.value = true
  profileError.value = ''
  try {
    await apiPut('/api/auth/profile', { ...profileForm })
    ElMessage.success('资料已保存')
    if (currentUser.value) currentUser.value.nickname = profileForm.nickname
    await refresh()
  }
  catch (reason) {
    profileError.value = errorText(reason)
  }
  finally {
    savingProfile.value = false
  }
}

async function savePassword() {
  if (!await validateForm(passwordRef.value)) return
  savingPassword.value = true
  passwordError.value = ''
  try {
    await apiPut('/api/auth/password', {
      oldPassword: passwordForm.oldPassword,
      newPassword: passwordForm.newPassword,
    })
    ElMessage.success('密码已修改')
    Object.assign(passwordForm, { oldPassword: '', newPassword: '', confirmPassword: '' })
  }
  catch (reason) {
    passwordError.value = errorText(reason)
  }
  finally {
    savingPassword.value = false
  }
}
</script>

<template>
  <div v-loading="pending">
    <AdminPageHeader title="个人资料" subtitle="修改昵称、联系方式与登录密码，账号与部门由管理员维护。" />
    <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
    <div v-else class="profile-layout">
      <el-card shadow="never">
        <template #header>基本信息</template>
        <el-descriptions :column="2" border size="small" style="margin-bottom: 18px;">
          <el-descriptions-item label="用户名">{{ data?.username }}</el-descriptions-item>
          <el-descriptions-item label="部门">{{ data?.deptName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ data?.createTime || '—' }}</el-descriptions-item>
        </el-descriptions>
        <el-form ref="profileRef" :model="profileForm" :rules="profileRules" label-width="88px" @submit.prevent="saveProfile">
          <el-row :gutter="16">
            <el-col :span="12">
              <el-form-item label="昵称" prop="nickname">
                <el-input v-model="profileForm.nickname" maxlength="30" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="性别">
                <el-radio-group v-model="profileForm.sex">
                  <el-radio :value="0">保密</el-radio>
                  <el-radio :value="1">男</el-radio>
                  <el-radio :value="2">女</el-radio>
                </el-radio-group>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="邮箱">
                <el-input v-model="profileForm.email" maxlength="100" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="手机">
                <el-input v-model="profileForm.phone" maxlength="20" />
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item label="备注">
                <el-input v-model="profileForm.remark" type="textarea" :rows="3" maxlength="500" show-word-limit />
              </el-form-item>
            </el-col>
          </el-row>
          <el-alert v-if="profileError" style="margin-bottom: 12px;" :title="profileError" type="error" show-icon :closable="false" />
          <el-button type="primary" :loading="savingProfile" @click="saveProfile">保存资料</el-button>
        </el-form>
      </el-card>

      <el-card shadow="never">
        <template #header>修改密码</template>
        <el-form ref="passwordRef" :model="passwordForm" :rules="passwordRules" label-width="88px" style="max-width: 420px;" @submit.prevent="savePassword">
          <el-form-item label="原密码" prop="oldPassword">
            <el-input v-model="passwordForm.oldPassword" type="password" show-password autocomplete="current-password" />
          </el-form-item>
          <el-form-item label="新密码" prop="newPassword">
            <el-input v-model="passwordForm.newPassword" type="password" show-password autocomplete="new-password" />
          </el-form-item>
          <el-form-item label="确认密码" prop="confirmPassword">
            <el-input v-model="passwordForm.confirmPassword" type="password" show-password autocomplete="new-password" />
          </el-form-item>
          <el-alert v-if="passwordError" style="margin-bottom: 12px;" :title="passwordError" type="error" show-icon :closable="false" />
          <el-button type="primary" plain :loading="savingPassword" @click="savePassword">更新密码</el-button>
        </el-form>
      </el-card>
    </div>
  </div>
</template>

<style scoped lang="scss">
.profile-layout {
  display: grid;
  gap: 14px;
}
</style>