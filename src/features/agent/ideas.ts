import { useMemo } from 'react'
import { useMinutes } from '../../lib/hooks'
import { addDays } from '../../lib/utils'
import { isOpenTask } from '../../store/selectors'
import { useData } from '../../store/useApp'
import { useWorkSummary } from '../jobs/summary'

// Câu gợi ý lấy từ tình hình thật của người dùng, việc cần xử lý đứng trước.
export function useIdeas(): string[] {
  const tasks = useData((data) => data.tasks)
  const { waiting } = useWorkSummary()
  const evening = useMinutes() >= 18 * 60
  return useMemo(() => {
    const today = addDays(0)
    const open = tasks.filter(isOpenTask)
    const overdue = open.some((task) => task.due && task.due < today)
    const urgent = open.find((task) => task.priority === 'Cao' && task.due > today)
    const later = open.some((task) => task.due === today && task.priority !== 'Cao')
    return [
      waiting > 0 && 'Có gì đang chờ mình?',
      open.length > 2 && 'Lên kế hoạch tuần này',
      urgent && `Lên kế hoạch cho ${urgent.title}`,
      overdue && 'Dời việc quá hạn sang mai',
      later && 'Dời việc chưa gấp sang mai',
      evening && 'Mai có gì?',
      'Mình thấy áp lực vì deadline quá',
      'Xếp giúp mình lịch ôn IELTS',
      'Bạn làm được gì?',
    ].filter((idea): idea is string => Boolean(idea))
  }, [tasks, waiting, evening])
}
