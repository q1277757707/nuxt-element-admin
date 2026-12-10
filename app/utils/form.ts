import type { FormInstance, FormItemRule } from 'element-plus'
import { nextTick } from 'vue'

export function requiredRule(label: string, trigger: 'blur' | 'change' = 'blur'): FormItemRule {
  return { required: true, message: `请填写${label}`, trigger }
}

export function chooseRule(label: string): FormItemRule {
  return { required: true, message: `请选择${label}`, trigger: 'change' }
}

export async function validateForm(form?: FormInstance) {
  if (!form) return false
  try {
    await form.validate()
    return true
  }
  catch {
    return false
  }
}

export function resetForm(form: { value?: FormInstance }) {
  nextTick(() => form.value?.clearValidate())
}
