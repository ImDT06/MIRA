import { useNavigate } from 'react-router'
import { useData } from '../../store/useApp'
import type { Ref } from '../../store/types'
import type { Ask } from '../agent/MiraSays'
import { startJob } from './actions'
import { PLANS } from './plans'
import { jobState } from './status'

// Việc nền MIRA làm được cho mục đang mở, kèm tình trạng nếu đã giao.
export function useTopicJob(title: string, about: Ref): { note: string; ask?: Ask; ready?: boolean } {
  const navigate = useNavigate()
  const jobs = useData((data) => data.jobs)
  const conversations = useData((data) => data.conversations)
  const plan = PLANS.find((item) => item.topic.test(title))
  if (!plan) return { note: '' }
  const job = jobs.find((item) => item.about === about && item.planId === plan.id)
  const state = job && jobState(job, { conversations })
  const name = plan.title.charAt(0).toLowerCase() + plan.title.slice(1)
  const open = { label: 'Xem kết quả', run: () => void navigate('/me/jobs') }
  if (state === 'running') return { note: `Mình đang làm ${name} (bước ${Math.min((job?.step ?? 0) + 1, job?.steps.length ?? 1)}/${job?.steps.length}).`, ask: { label: 'Xem tiến độ', run: open.run } }
  if (state === 'waiting') return { note: `Mình làm xong ${name}, chờ bạn xem.`, ask: open, ready: true }
  if (state === 'done') return { note: '' }
  return { note: '', ask: { label: `Viết ${name}`.replace('Viết bản nháp', 'Viết nháp').replace(/^Viết (email|câu hỏi)/, 'Soạn $1').replace(/^Viết dàn ý/, 'Soạn dàn ý'), run: () => startJob(plan.id, about) } }
}
