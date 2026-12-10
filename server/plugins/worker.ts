import { registerJobs } from '@@/server/jobs'

export default defineNitroPlugin(async () => {
  registerJobs()
  try {
    await runMigrations()
  }
  catch (error) {
    console.error('[migrate]', error)
  }
  const tick = async () => {
    try {
      await runDueSchedules()
      await processJobs()
    }
    catch (error) {
      console.error('[queue]', error)
    }
  }
  const timer = setInterval(() => { void tick() }, 60_000)
  timer.unref?.()
})
