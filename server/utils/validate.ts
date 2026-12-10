/** 集中校验入参，用法接近 Laravel Form Request */
export function check<T extends Record<string, FieldRule>>(body: Record<string, unknown>, rules: T) {
  const data = {} as { [K in keyof T]: T[K]['type'] extends 'int' ? number : string }
  for (const key of Object.keys(rules) as Array<keyof T & string>) {
    const rule = rules[key]
    if (!rule) continue
    const label = rule.label || key
    if (rule.type === 'int') {
      const number = asInt(body[key])
      if (rule.required && body[key] !== 0 && body[key] !== '0' && !number) apiFail(400, `请填写${label}`)
      if (rule.min != null && number < rule.min) apiFail(400, `${label}不能小于 ${rule.min}`)
      if (rule.max != null && number > rule.max) apiFail(400, `${label}不能大于 ${rule.max}`)
      if (rule.oneOf && !rule.oneOf.includes(number)) apiFail(400, `${label}不正确`)
      data[key] = number as (typeof data)[typeof key]
      continue
    }
    const text = asText(body[key])
    if (rule.required && !text) apiFail(400, `请填写${label}`)
    if (rule.min != null && text.length < rule.min) apiFail(400, `${label}至少 ${rule.min} 个字符`)
    if (rule.max != null && text.length > rule.max) apiFail(400, `${label}不能超过 ${rule.max} 个字符`)
    if (text && rule.pattern && !rule.pattern.test(text)) apiFail(400, rule.message || `${label}格式不正确`)
    data[key] = text as (typeof data)[typeof key]
  }
  return data
}

type FieldRule = {
  label?: string
  required?: boolean
  min?: number
  max?: number
  pattern?: RegExp
  message?: string
  oneOf?: Array<string | number>
  type?: 'string' | 'int'
}
