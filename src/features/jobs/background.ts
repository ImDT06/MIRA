import { useEffect } from 'react'
import { useAccount } from '../../store/useApp'
import { checkReminders } from '../reminders/reminders'
import { advanceJobs } from './actions'
import { sendNudge } from './nudges'

const FIRST_NUDGE_MS = 6_000
const NUDGE_EVERY_MS = 30_000

// Thay cho máy chủ trong bản demo: chạy việc nền và kiểm tra xem có gì đáng nhắn không khi app đang mở.
export function useBackgroundWork() {
  const ready = useAccount()?.welcomed ?? false
  useEffect(() => {
    if (!ready) return
    const jobs = setInterval(advanceJobs, 500)
    const reminders = setInterval(checkReminders, 1000)
    const first = setTimeout(() => sendNudge(), FIRST_NUDGE_MS)
    const nudges = setInterval(() => sendNudge(), NUDGE_EVERY_MS)
    return () => {
      clearInterval(jobs)
      clearInterval(reminders)
      clearTimeout(first)
      clearInterval(nudges)
    }
  }, [ready])
}
