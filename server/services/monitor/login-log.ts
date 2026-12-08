import type { H3Event } from 'h3'

export async function listLoginLogs(event: H3Event) {
  const { query, page, pageSize, offset } = pageParams(event)
  const username = asText(query.username)
  const status = asText(query.status)
  const filtered = useKysely()
    .selectFrom('sys_logininfor')
    .$if(Boolean(username), qb => qb.where(like('username', username)))
    .$if(status === '0' || status === '1', qb => qb.where('status', '=', Number(status)))
  const totalRow = await filtered.select(eb => eb.fn.countAll<number>().as('total')).executeTakeFirstOrThrow()
  const rows = await filtered.select([
    'info_id',
    'username',
    'ipaddr',
    'status',
    'msg',
    formatTime('login_time').as('login_time'),
  ]).orderBy('info_id', 'desc').limit(pageSize).offset(offset).execute()
  return {
    rows: rows.map(row => ({
      infoId: Number(row.info_id),
      username: String(row.username),
      ipaddr: String(row.ipaddr),
      status: Number(row.status),
      msg: String(row.msg),
      loginTime: String(row.login_time || ''),
    })),
    total: Number(totalRow.total || 0),
    page,
    pageSize,
  }
}
