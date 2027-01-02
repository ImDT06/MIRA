import { CalendarDays, Check, ListChecks } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { cn } from '../../lib/utils'
import type { PlanCard, PlanItem } from '../../store/types'
import { patchCard, rejectCard, type MessageRef } from '../chat/actions'
import { CardActions, StateCard } from '../chat/Cards'
import { executePlan, planLabel, whenLabel } from './planner'

// Kế hoạch MIRA lập: đã xem gì, định làm gì, lúc nào. Bỏ chọn từng mục, hoặc nhắn để sửa, rồi duyệt một lần.
export function PlanCardView({ card, target }: { card: PlanCard; target: MessageRef }) {
  const navigate = useNavigate()
  if (card.state === 'rejected') return <StateCard state="muted" overline="Đã bỏ qua" title={card.title} description="Mình không thay đổi gì." />
  if (card.state === 'replaced') return <StateCard state="muted" overline="Bản trước" title={card.title} description="Mình đã sửa lại ở bên dưới." />
  const done = card.state === 'done'
  const shown = done ? card.items.filter((item) => !item.off) : card.items
  const groups = [
    { title: 'Làm gì', items: shown.filter((item) => item.kind !== 'event') },
    { title: 'Lúc nào', items: shown.filter((item) => item.kind === 'event') },
  ].filter(({ items }) => items.length)
  const toggle = (item: PlanItem) =>
    patchCard(target, 'plan', (current) => {
      const entry = current.items.find(({ id }) => id === item.id)
      if (entry) entry.off = !entry.off
    })
  const label = planLabel(card.items)

  return (
    <StateCard
      state={done ? 'done' : 'pending'}
      overline={done ? 'Đã thực hiện' : 'MIRA lập kế hoạch'}
      status={
        <span className="t-small text-text-secondary">{label || 'Chưa chọn mục nào'}</span>
      }
      title={card.title}
    >
      {!done && card.sources.length > 0 && (
        <p className="t-small mt-1 text-text-secondary">
          Đã xem:{' '}
          {card.sources.map((source, index) => (
            <span key={source.text}>
              {index > 0 && ', '}
              <Link to={source.to} className="underline decoration-border-default underline-offset-4 hover:decoration-current">
                {source.text}
              </Link>
            </span>
          ))}
        </p>
      )}
      {groups.map(({ title, items }) => (
        <div key={title} className="mt-3">
          {groups.length > 1 && <p className="t-caption text-text-secondary">{title}</p>}
          <ul>
            {items.map((item) => {
              const Icon = item.kind === 'event' ? CalendarDays : ListChecks
              const time = whenLabel(item)
              // Tên buổi trùng tên kế hoạch thì chỉ cần nói giờ.
              const main = item.kind === 'event' && item.title === card.title ? time : item.title
              const body = (
                <span className="min-w-0 flex-1 py-1.5">
                  <span className={cn('t-body block tabular-nums', item.off && 'text-text-secondary line-through')}>{main}</span>
                  {time && main !== time && <span className="t-small block tabular-nums text-text-secondary">{item.kind === 'task' ? `Trước ${time}` : time}</span>}
                </span>
              )
              return (
                <li key={item.id}>
                  {done ? (
                    <span className="flex min-h-10 items-center gap-3">
                      <Icon size={18} className="shrink-0 text-text-secondary" aria-hidden="true" />
                      {body}
                    </span>
                  ) : (
                    <button type="button" role="checkbox" aria-checked={!item.off} onClick={() => toggle(item)} className="flex min-h-11 w-full items-center gap-3 text-left">
                      <span aria-hidden="true" className={cn('inline-flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.6px] transition-colors', item.off ? 'border-text-secondary/50' : 'border-primary bg-primary text-on-primary')}>
                        {!item.off && <Check size={14} strokeWidth={3} />}
                      </span>
                      {body}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      <CardActions>
        {done ? (
          <Button variant="secondary" small onClick={() => navigate(shown.some((item) => item.kind === 'event') ? `/space/calendar?date=${shown.find((item) => item.kind === 'event')?.date}` : '/space/tasks')}>
            {shown.some((item) => item.kind === 'event') ? 'Xem trong lịch' : 'Xem việc'}
          </Button>
        ) : (
          <>
            <Button small disabled={!label} onClick={() => executePlan(target)}>
              Làm theo kế hoạch
            </Button>
            <Button variant="secondary" small onClick={() => rejectCard(target, 'plan')}>
              Bỏ qua
            </Button>
          </>
        )}
      </CardActions>
    </StateCard>
  )
}
