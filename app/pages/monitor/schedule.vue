<script setup lang="ts">
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { QuestionFilled } from '@element-plus/icons-vue'

interface SchedulePlan {
  mode: 'minute' | 'hour' | 'day' | 'week' | 'month'
  every?: number
  minute?: number
  hour?: number
  day?: number
  days?: number[]
}
interface ScheduleRow {
  scheduleId: number
  name: string
  handler: string
  ready: boolean
  plan: SchedulePlan
  planText: string
  payload: string
  status: number
  remark: string
  lastRun: string
}
interface JobHandler {
  id: string
  title: string
  remark: string
}

useHead({ title: '定时任务' })
const { can } = useCan()
const { data, pending, error, refresh } = await useApiFetch<{ rows: ScheduleRow[], handlers: JobHandler[] }>('/api/monitor/schedule')
const editorOpen = ref(false)
const saving = ref(false)
const running = ref(false)
const actionError = ref('')
const form = reactive({ scheduleId: 0, name: '', handler: '', payload: '{}', status: 0, remark: '', mode: 'day' as SchedulePlan['mode'], every: 5, hour: 8, minute: 0, day: 1, days: [1, 2, 3, 4, 5] as number[] })
const editorRef = ref<FormInstance>()
const rules = computed<FormRules>(() => ({
  name: [requiredRule('名称')],
  handler: [chooseRule('标识')],
  days: form.mode === 'week' ? [{ required: true, type: 'array', min: 1, message: '请选择星期', trigger: 'change' }] : [],
}))
const handlers = computed(() => data.value?.handlers || [])
const minuteEvery = [1, 2, 3, 5, 10, 15, 20, 30]
const hourEvery = [1, 2, 3, 4, 6, 8, 12]
const hours = Array.from({ length: 24 }, (_, index) => index)
const minutes = Array.from({ length: 60 }, (_, index) => index)
const monthDays = Array.from({ length: 31 }, (_, index) => index + 1)
const weekOptions = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 0 },
]
const planPreview = computed(() => {
  const hour = String(form.hour).padStart(2, '0')
  const minute = String(form.minute).padStart(2, '0')
  if (form.mode === 'minute') return `每隔 ${form.every} 分钟执行`
  if (form.mode === 'hour') return form.every === 1 ? `每小时的 ${minute} 分执行` : `每隔 ${form.every} 小时，在第 ${form.minute} 分执行`
  if (form.mode === 'week') {
    const names = weekOptions.filter(item => form.days.includes(item.value)).map(item => item.label)
    return names.length ? `每${names.join('、')} ${hour}:${minute} 执行` : '请选择星期'
  }
  if (form.mode === 'month') return `每月 ${form.day} 日 ${hour}:${minute} 执行`
  return `每天 ${hour}:${minute} 执行`
})

function blankPlan() {
  form.mode = 'day'
  form.every = 5
  form.hour = 8
  form.minute = 0
  form.day = 1
  form.days = [1, 2, 3, 4, 5]
}
function openCreate() {
  const first = handlers.value[0]
  Object.assign(form, { scheduleId: 0, name: first?.title || '', handler: first?.id || '', payload: '{}', status: 1, remark: '' })
  blankPlan()
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
function openEdit(row: ScheduleRow | Record<string, any>) {
  Object.assign(form, row)
  const plan = row.plan || {}
  form.mode = plan.mode || 'day'
  form.every = plan.every || 5
  form.hour = plan.hour ?? 8
  form.minute = plan.minute ?? 0
  form.day = plan.day || 1
  form.days = Array.isArray(plan.days) ? [...plan.days] : [1, 2, 3, 4, 5]
  actionError.value = ''
  editorOpen.value = true
  resetForm(editorRef)
}
function pickHandler(id: string) {
  const item = handlers.value.find(handler => handler.id === id)
  if (item && !form.name) form.name = item.title
}
async function save() {
  if (!await validateForm(editorRef.value)) return
  saving.value = true
  actionError.value = ''
  try {
    const body = { ...form, plan: { mode: form.mode, every: form.every, hour: form.hour, minute: form.minute, day: form.day, days: form.days } }
    if (form.scheduleId) await apiPut('/api/monitor/schedule', body)
    else await apiPost('/api/monitor/schedule', body)
    editorOpen.value = false
    ElMessage.success('已保存')
    await refresh()
  }
  catch (reason) {
    actionError.value = errorText(reason)
  }
  finally {
    saving.value = false
  }
}
async function run(id = 0) {
  running.value = true
  try {
    await apiPost(id ? `/api/monitor/schedule/${id}/run` : '/api/monitor/schedule/run')
    ElMessage.success('已执行')
    await refresh()
  }
  catch (reason) {
    notifyError(reason)
  }
  finally {
    running.value = false
  }
}
async function remove(row: ScheduleRow | Record<string, any>) {
  if (!await confirmAction(`删除定时任务 ${row.name}？`)) return
  try {
    await apiDelete(`/api/monitor/schedule/${row.scheduleId}`)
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
    <AdminPageHeader title="定时任务" subtitle="选择本地函数和执行时间。时间在面板里选，到点后把参数传给函数。">
      <el-button v-if="can('monitor:schedule:run')" :loading="running" @click="run(0)">执行到期任务</el-button>
      <el-button v-if="can('monitor:schedule:run')" type="primary" @click="openCreate">新增</el-button>
    </AdminPageHeader>
    <el-card shadow="never">
      <el-alert v-if="error" :title="errorText(error)" type="error" show-icon :closable="false" />
      <el-table v-loading="pending" :data="data?.rows || []" stripe>
        <el-table-column prop="name" label="名称" width="160" />
        <el-table-column label="标识" min-width="160">
          <template #default="{ row }">
            <span>{{ row.handler }}</span>
            <el-tag v-if="!row.ready" type="danger" style="margin-left: 8px;">未注册</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="payload" label="参数" min-width="140" show-overflow-tooltip />
        <el-table-column prop="planText" label="执行时间" min-width="180" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'info' : 'success'">{{ row.status === 1 ? '暂停' : '正常' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="lastRun" label="上次执行" width="180" />
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button v-if="can('monitor:schedule:run')" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="can('monitor:schedule:run')" link type="primary" @click="run(row.scheduleId)">执行</el-button>
            <el-button v-if="can('monitor:schedule:run')" link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
    <el-dialog class="admin-dialog" v-model="editorOpen" :title="form.scheduleId ? '编辑定时任务' : '新增定时任务'" width="640px">
      <el-form ref="editorRef" :model="form" :rules="rules" label-width="96px">
        <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="50" placeholder="例如 每天清理日志" /></el-form-item>
        <el-form-item prop="handler">
          <template #label>
            <span class="field-label">
              标识
              <el-tooltip placement="right" :trigger="['hover', 'click']" popper-class="handler-tip-popper" :popper-options="{ strategy: 'fixed' }">
                <template #content>
                  <div class="handler-tip">在 server/jobs/index.ts 里调用 registerJob 注册。第一个参数就是标识，例如 order.close。保存并重启服务后，会出现在这个下拉里。</div>
                </template>
                <button type="button" class="field-help" aria-label="标识在哪里添加">
                  <el-icon><QuestionFilled /></el-icon>
                </button>
              </el-tooltip>
            </span>
          </template>
          <el-select v-model="form.handler" placeholder="选择本地函数" style="width: 100%;" @change="pickHandler">
            <el-option v-for="item in handlers" :key="item.id" :label="`${item.id} ${item.title}`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="参数"><el-input v-model="form.payload" type="textarea" :rows="3" placeholder='{"days":30}' /></el-form-item>
        <el-form-item label="执行时间">
          <el-radio-group v-model="form.mode">
            <el-radio value="minute">每隔几分钟</el-radio>
            <el-radio value="hour">每隔几小时</el-radio>
            <el-radio value="day">每天</el-radio>
            <el-radio value="week">每周</el-radio>
            <el-radio value="month">每月</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.mode === 'minute'" label="间隔">
          <el-select v-model="form.every" style="width: 180px;">
            <el-option v-for="item in minuteEvery" :key="item" :label="`${item} 分钟`" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="form.mode === 'hour'" label="间隔">
          <el-select v-model="form.every" style="width: 140px;">
            <el-option v-for="item in hourEvery" :key="item" :label="`${item} 小时`" :value="item" />
          </el-select>
          <el-select v-model="form.minute" style="width: 120px; margin-left: 8px;">
            <el-option v-for="item in minutes" :key="item" :label="`${item} 分`" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="form.mode === 'week'" label="星期" prop="days">
          <el-checkbox-group v-model="form.days">
            <el-checkbox v-for="item in weekOptions" :key="item.value" :value="item.value">{{ item.label }}</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
        <el-form-item v-if="form.mode === 'month'" label="日期">
          <el-select v-model="form.day" style="width: 140px;">
            <el-option v-for="item in monthDays" :key="item" :label="`${item} 日`" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="form.mode === 'day' || form.mode === 'week' || form.mode === 'month'" label="时刻">
          <el-select v-model="form.hour" style="width: 120px;">
            <el-option v-for="item in hours" :key="item" :label="`${item} 时`" :value="item" />
          </el-select>
          <el-select v-model="form.minute" style="width: 120px; margin-left: 8px;">
            <el-option v-for="item in minutes" :key="item" :label="`${item} 分`" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="说明"><span>{{ planPreview }}</span></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="0">正常</el-radio>
            <el-radio :value="1">暂停</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" maxlength="200" /></el-form-item>
        <el-alert v-if="actionError" :title="actionError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="editorOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.field-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.field-help {
  display: inline-flex;
  align-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: #94a3b8;
  cursor: help;
  font-size: 14px;
  line-height: 1;
}
.handler-tip {
  max-width: 260px;
  line-height: 1.5;
}
</style>

<style>
.handler-tip-popper {
  z-index: 5000 !important;
  max-width: 280px;
}
</style>
