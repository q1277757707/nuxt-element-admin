<script setup lang="ts">
import type { DictData, DictType, PageResult } from '@@/shared/types/system'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

useHead({ title: '字典管理' })
const { can } = useCan()
const typePage = ref(1)
const dataPage = ref(1)
const typeName = ref('')
const appliedName = ref('')
const selectedType = ref('')
const { data: types, pending, error, refresh: refreshTypes } = await useApiFetch<PageResult<DictType>>('/api/system/dict/type', {
  query: computed(() => ({ page: typePage.value, pageSize: 10, dictName: appliedName.value || undefined })),
})
const { data: details, pending: dataPending, refresh: refreshData } = await useApiFetch<PageResult<DictData>>('/api/system/dict/data', {
  query: computed(() => ({ dictType: selectedType.value, page: dataPage.value, pageSize: 10 })),
})
watch(types, (value) => {
  if (!selectedType.value && value?.rows[0]) selectedType.value = value.rows[0].dictType
}, { immediate: true })

const typeOpen = ref(false)
const dataOpen = ref(false)
const saving = ref(false)
const actionError = ref('')
const typeForm = reactive({ dictId: 0, dictName: '', dictType: '', status: 0, remark: '' })
const dataForm = reactive({ dictCode: 0, dictType: '', dictLabel: '', dictValue: '', dictSort: 0, status: 0, remark: '' })
const typeRef = ref<FormInstance>()
const dataRef = ref<FormInstance>()
const typeRules: FormRules = {
  dictName: [requiredRule('字典名称')],
  dictType: [requiredRule('字典类型')],
}
const dataRules: FormRules = {
  dictLabel: [requiredRule('字典标签')],
  dictValue: [requiredRule('字典键值')],
}
const currentType = computed(() => types.value?.rows.find(item => item.dictType === selectedType.value))

function choose(type: string) {
  selectedType.value = type
  dataPage.value = 1
}
function openType(row?: DictType) {
  Object.assign(typeForm, row || { dictId: 0, dictName: '', dictType: '', status: 0, remark: '' })
  actionError.value = ''
  typeOpen.value = true
  resetForm(typeRef)
}
function openData(row?: DictData | Record<string, any>) {
  Object.assign(dataForm, row || { dictCode: 0, dictType: selectedType.value, dictLabel: '', dictValue: '', dictSort: 0, status: 0, remark: '' })
  actionError.value = ''
  dataOpen.value = true
  resetForm(dataRef)
}
async function saveType() {
  if (!await validateForm(typeRef.value)) return
  saving.value = true
  actionError.value = ''
  try {
    await apiSave('/api/system/dict/type', { ...typeForm }, 'dictId')
    typeOpen.value = false
    ElMessage.success('保存成功')
    await refreshTypes()
  }
  catch (reason) {
    actionError.value = errorText(reason)
  }
  finally {
    saving.value = false
  }
}
async function saveData() {
  if (!await validateForm(dataRef.value)) return
  saving.value = true
  actionError.value = ''
  try {
    await apiSave('/api/system/dict/data', { ...dataForm, dictType: selectedType.value }, 'dictCode')
    dataOpen.value = false
    ElMessage.success('保存成功')
    await refreshData()
  }
  catch (reason) {
    actionError.value = errorText(reason)
  }
  finally {
    saving.value = false
  }
}
async function removeType(row: DictType) {
  if (!await confirmAction(`删除字典 ${row.dictName}？`)) return
  try {
    await apiDelete(`/api/system/dict/type/${row.dictId}`)
    if (selectedType.value === row.dictType) selectedType.value = ''
    ElMessage.success('已删除')
    await refreshTypes()
  }
  catch (reason) {
    notifyError(reason)
  }
}
async function removeData(row: DictData | Record<string, any>) {
  if (!await confirmAction(`删除字典项 ${row.dictLabel}？`)) return
  try {
    await apiDelete(`/api/system/dict/data/${row.dictCode}`)
    ElMessage.success('已删除')
    await refreshData()
  }
  catch (reason) {
    notifyError(reason)
  }
}
</script>

<template>
  <div>
    <AdminPageHeader title="字典管理" subtitle="左侧维护字典类型，右侧维护对应键值数据。" />
    <el-row :gutter="16">
      <el-col :span="8">
        <el-card shadow="never">
          <template #header>
            <div class="page-toolbar" style="margin: 0;">
              <strong>字典类型</strong>
              <el-button v-if="can('system:dict:add')" type="primary" @click="openType()">新增</el-button>
            </div>
          </template>
          <el-input v-model="typeName" placeholder="搜索名称" clearable @keyup.enter="appliedName = typeName; typePage = 1" @clear="appliedName = ''; typePage = 1" />
          <el-alert v-if="error" style="margin-top: 12px;" :title="errorText(error)" type="error" show-icon :closable="false" />
          <el-table
            v-loading="pending"
            :data="types?.rows || []"
            highlight-current-row
            style="margin-top: 12px;"
            @current-change="(row: DictType | null) => row && choose(row.dictType)"
          >
            <el-table-column prop="dictName" label="名称" />
            <el-table-column prop="dictType" label="类型" />
          </el-table>
          <div class="pager">
            <el-pagination v-model:current-page="typePage" size="small" background layout="prev, pager, next" :page-size="10" :total="types?.total || 0" />
          </div>
          <div v-if="currentType" style="margin-top: 8px;">
            <el-button v-if="can('system:dict:edit')" link type="primary" @click="openType(currentType)">编辑类型</el-button>
            <el-button v-if="can('system:dict:remove')" link type="danger" @click="removeType(currentType)">删除类型</el-button>
          </div>
        </el-card>
      </el-col>
      <el-col :span="16">
        <el-card shadow="never">
          <template #header>
            <div class="page-toolbar" style="margin: 0;">
              <strong>{{ selectedType || '请选择字典' }}</strong>
              <el-button v-if="can('system:dict:add') && selectedType" type="primary" @click="openData()">新增数据</el-button>
            </div>
          </template>
          <el-table v-loading="dataPending" :data="details?.rows || []" stripe>
            <el-table-column prop="dictLabel" label="标签" />
            <el-table-column prop="dictValue" label="键值" />
            <el-table-column prop="dictSort" label="排序" width="80" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="row.status === 1 ? 'info' : 'success'">{{ row.status === 1 ? '停用' : '正常' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="140">
              <template #default="{ row }">
                <el-button v-if="can('system:dict:edit')" link type="primary" @click="openData(row)">编辑</el-button>
                <el-button v-if="can('system:dict:remove')" link type="danger" @click="removeData(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="pager">
            <el-pagination v-model:current-page="dataPage" background layout="total, prev, pager, next" :page-size="10" :total="details?.total || 0" />
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-dialog class="admin-dialog" v-model="typeOpen" :title="typeForm.dictId ? '编辑字典' : '新增字典'" width="520px">
      <el-form ref="typeRef" :model="typeForm" :rules="typeRules" label-width="80px">
        <el-form-item label="名称" prop="dictName"><el-input v-model="typeForm.dictName" /></el-form-item>
        <el-form-item label="类型" prop="dictType"><el-input v-model="typeForm.dictType" /></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="typeForm.status"><el-radio :value="0">正常</el-radio><el-radio :value="1">停用</el-radio></el-radio-group>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="typeForm.remark" type="textarea" :rows="2" /></el-form-item>
        <el-alert v-if="actionError" :title="actionError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="typeOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveType">保存</el-button>
      </template>
    </el-dialog>
    <el-dialog class="admin-dialog" v-model="dataOpen" :title="dataForm.dictCode ? '编辑字典数据' : '新增字典数据'" width="520px">
      <el-form ref="dataRef" :model="dataForm" :rules="dataRules" label-width="80px">
        <el-form-item label="标签" prop="dictLabel"><el-input v-model="dataForm.dictLabel" /></el-form-item>
        <el-form-item label="键值" prop="dictValue"><el-input v-model="dataForm.dictValue" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="dataForm.dictSort" :min="0" /></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="dataForm.status"><el-radio :value="0">正常</el-radio><el-radio :value="1">停用</el-radio></el-radio-group>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="dataForm.remark" type="textarea" :rows="2" /></el-form-item>
        <el-alert v-if="actionError" :title="actionError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="dataOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveData">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
