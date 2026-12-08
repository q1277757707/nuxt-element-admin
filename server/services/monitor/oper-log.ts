import type { H3Event } from 'h3'

export async function listOperLogs(event: H3Event) {
  const { query, page, pageSize, offset } = pageParams(event)
  const title = asText(query.title)
  const operName = asText(query.operName)
  const status = asText(query.status)
  const filtered = useKysely()
    .selectFrom('sys_oper_log')
    .$if(Boolean(title), qb => qb.where(like('title', title)))
    .$if(Boolean(operName), qb => qb.where(like('oper_name', operName)))
    .$if(status === '0' || status === '1', qb => qb.where('status', '=', Number(status)))
  const totalRow = await filtered.select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await filtered.select([
    'oper_id',
    'title',
    'business_type',
    'method',
    'oper_name',
    'oper_url',
    'oper_ip',
    'oper_param',
    'json_result',
    'status',
    'error_msg',
    'cost_time',
    formatTime('oper_time').as('oper_time'),
  ]).orderBy('oper_id', 'desc').limit(pageSize).offset(offset).execute()
  const types: Record<number, string> = { 0: '其他', 1: '新增', 2: '修改', 3: '删除' }
  return {
    rows: rows.map(row => ({
      operId: Number(row.oper_id),
      title: String(row.title),
      businessType: Number(row.business_type),
      businessName: types[Number(row.business_type)] || '其他',
      method: String(row.method),
      operName: String(row.oper_name),
      operUrl: String(row.oper_url),
      operIp: String(row.oper_ip),
      operParam: String(row.oper_param || ''),
      jsonResult: String(row.json_result || ''),
      status: Number(row.status),
      errorMsg: String(row.error_msg || ''),
      costTime: Number(row.cost_time),
      operTime: String(row.oper_time || ''),
    })),
    total: Number(totalRow.total || 0),
    page,
    pageSize,
  }
}
