import { registerJob } from '@@/server/utils/queue'

export { registerJob }

export function registerJobs() {
 // 第一个参数是标识。面板新增定时任务时选择它，填写的参数会传给函数。
  registerJob('order.close', async (payload) => {
    console.log('order.close', payload)
    const minutes = Number(payload.minutes || 30)
  }, { title: '关闭超时订单' })
}
