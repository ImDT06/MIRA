import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { GroupHeading, MetaLine } from '../../components/SourceTag'
import { Button } from '../../components/ui/Button'
import { cardTitle } from '../agent/intents'
import { startJob } from './actions'
import { PLANS } from './plans'
import { useWork } from './summary'

// Vòng tiến độ nhỏ: đang làm thì đầy dần, chờ duyệt thì đầy gần hết vì chỉ còn bước của bạn.
function Ring({ value, className }: { value: number; className: string }) {
  const length = 2 * Math.PI * 8
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" strokeWidth="2.5" stroke="currentColor" aria-hidden="true" className={`shrink-0 -rotate-90 ${className}`}>
      <circle cx="11" cy="11" r="8" opacity="0.25" />
      <circle cx="11" cy="11" r="8" strokeLinecap="round" strokeDasharray={length} strokeDashoffset={length * (1 - value)} className="transition-[stroke-dashoffset] duration-500" />
    </svg>
  )
}

const ROW = '-mx-2 flex min-h-14 items-center gap-3 rounded-ctl px-2 py-1.5'

// Việc MIRA đang làm và đang chờ bạn, dùng ở đầu màn Việc và ở khung bên phải Trang chủ.
export function WorkList({ suggest }: { suggest?: boolean }) {
  const { jobs, waiting } = useWork()
  const [open, setOpen] = useState(true)
  const active = jobs.filter(({ state }) => state === 'running' || state === 'failed')
  const ideas = suggest ? PLANS.filter((plan) => !jobs.some(({ job, state }) => job.planId === plan.id && state !== 'stopped' && state !== 'rejected')).slice(0, 1) : []
  const count = active.length + waiting.length
  if (!count && !ideas.length) return null
  return (
    <section aria-labelledby="work-heading">
      <GroupHeading id="work-heading" title={count ? 'MIRA lo giúp bạn' : 'MIRA làm giúp được'} count={count || undefined} open={open} onToggle={() => setOpen(!open)} />
      {open && (
        <ul className="mt-1 flex flex-col">
          {waiting.map((item) => (
            <li key={item.id}>
              <Link to="/me/jobs" className={`${ROW} hover:bg-bg-muted`}>
                <Ring value={0.85} className="text-warning" />
                <span className="min-w-0 flex-1">
                  <span className="t-title block truncate">{item.kind === 'card' ? cardTitle(item.message.card).replace(/^“(.*)”$/, '$1') : `Dời ${item.run.proposal?.items.length ?? 0} việc chưa xong`}</span>
                  <MetaLine className="truncate" parts={[{ text: 'Chờ bạn xem', tone: 'warning' }, { text: item.from }]} />
                </span>
                <ChevronRight size={18} className="shrink-0 text-text-secondary" aria-hidden="true" />
              </Link>
            </li>
          ))}
          {active.map(({ job, state }) => (
            <li key={job.id}>
              <Link to="/me/jobs" className={`${ROW} hover:bg-bg-muted`}>
                <Ring value={job.step / job.steps.length} className={state === 'failed' ? 'text-danger' : 'text-info'} />
                <span className="min-w-0 flex-1">
                  <span className="t-title block truncate">{job.title}</span>
                  <MetaLine className="truncate" parts={state === 'failed' ? [{ text: 'Gặp lỗi', tone: 'danger' }, { text: 'mở để làm lại' }] : [{ text: 'Đang làm', tone: 'info' }, { text: job.steps[job.step] ?? 'sắp xong' }]} />
                </span>
                <ChevronRight size={18} className="shrink-0 text-text-secondary" aria-hidden="true" />
              </Link>
            </li>
          ))}
          {ideas.map((plan) => (
            <li key={plan.id} className={ROW}>
              <Ring value={0} className="text-text-secondary" />
              <span className="min-w-0 flex-1">
                <span className="t-title block truncate">{plan.title}</span>
                <MetaLine parts={[{ text: 'Gợi ý, MIRA làm nền' }]} />
              </span>
              <Button variant="secondary" small onClick={() => startJob(plan.id)}>
                Bắt đầu
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
