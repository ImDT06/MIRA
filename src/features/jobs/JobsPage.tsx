import { ListTodo, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Chip, EmptyState } from '../../components/ui/Controls'
import { linkClass, Screen, SectionHeading } from '../../layout/Screen'
import { RunProposal } from '../automation/AutomationPages'
import { CardView } from '../chat/Cards'
import { EmailConfirm } from '../chat/EmailConfirm'
import { startJob } from './actions'
import { JobProgress } from './JobProgress'
import { PLANS } from './plans'
import type { WaitingItem } from './status'
import { useWork } from './summary'

const RECENT_LIMIT = 5

function Waiting({ item }: { item: WaitingItem }) {
  const [confirming, setConfirming] = useState(false)
  const to = item.kind === 'card' ? `/chat/thread?c=${item.conversationId}` : `/me/automation/${item.workflowId}?run=${item.id}`
  const card = item.kind === 'card' ? item.message.card : undefined
  const target = item.kind === 'card' && { conversationId: item.conversationId, messageId: item.id }
  return (
    <li>
      <Link to={to} className="t-small inline-flex min-h-11 max-w-full items-center font-semibold text-accent hover:underline">
        <span className="truncate">Từ: {item.from}</span>
      </Link>
      {item.kind === 'proposal' && <RunProposal workflowId={item.workflowId} run={item.run} />}
      {card && target && <CardView card={card} target={target} onRequest={() => setConfirming(true)} />}
      {confirming && card?.kind === 'email' && target && <EmailConfirm card={card} target={target} onClose={() => setConfirming(false)} />}
    </li>
  )
}

// Màn thêm so với D3: việc MIRA đang làm nền và mọi thứ đang chờ người dùng quyết định.
export function JobsPage() {
  const fromHome = (useLocation().state as { from?: string } | null)?.from === 'home'
  const { jobs, waiting } = useWork()
  const active = jobs.filter(({ state }) => state === 'running' || state === 'failed')
  const recent = jobs.filter(({ state }) => state === 'done' || state === 'rejected' || state === 'stopped').slice(0, RECENT_LIMIT)
  // Việc đang chạy hoặc đang chờ duyệt thì không gợi ý giao lại.
  const suggestions = PLANS.filter((plan) => !jobs.some(({ job, state }) => job.planId === plan.id && (state === 'running' || state === 'failed' || state === 'waiting')))

  return (
    <Screen title="MIRA đang làm" back={fromHome ? '/' : '/me'}>
      <p className="t-body text-text-secondary">Bạn giao việc, MIRA làm ở nền. Chưa có gì được lưu hay gửi đi cho đến khi bạn xác nhận.</p>

      {suggestions.length > 0 && (
        <section aria-labelledby="suggest-heading">
          <SectionHeading id="suggest-heading" title="Giao thêm việc" />
          <div className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((plan) => (
              <Chip key={plan.id} onClick={() => startJob(plan.id)}>
                <Plus size={18} className="shrink-0 text-accent" aria-hidden="true" />
                {plan.title}
              </Chip>
            ))}
          </div>
        </section>
      )}

      {active.length > 0 && (
        <section aria-labelledby="running-heading">
          <SectionHeading id="running-heading" title={active.some(({ state }) => state === 'running') ? 'Đang chạy' : 'Cần làm lại'} />
          <ul className="mt-2 flex flex-col gap-3">
            {active.map(({ job, state }) => (
              <li key={job.id}>
                <JobProgress job={job} state={state} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {waiting.length > 0 && (
        <section aria-labelledby="waiting-heading">
          <SectionHeading id="waiting-heading" title={`Chờ bạn quyết định (${waiting.length})`} />
          <ul className="flex flex-col gap-2">
            {waiting.map((item) => (
              <Waiting key={item.id} item={item} />
            ))}
          </ul>
        </section>
      )}

      {active.length === 0 && waiting.length === 0 && <EmptyState icon={<ListTodo />} text="Không có việc nào đang chạy hay chờ bạn." />}

      {recent.length > 0 && (
        <section aria-labelledby="recent-heading">
          <SectionHeading
            id="recent-heading"
            title="Gần đây"
            action={
              <Link to="/me/activity" className={linkClass}>
                Xem Nhật ký
              </Link>
            }
          />
          <ul className="mt-2 flex flex-col gap-3">
            {recent.map(({ job, state }) => (
              <li key={job.id}>
                <JobProgress job={job} state={state} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  )
}
