import { ArrowRight, CalendarDays, Check, CircleAlert, Clock, Mail, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Sparkle } from '../../components/Logo'
import { Button } from '../../components/ui/Button'
import { Chip, Tag } from '../../components/ui/Controls'
import { Field, TextareaField } from '../../components/ui/Field'
import { cn, dueLabel, isEmail } from '../../lib/utils'
import type { Card, ConfirmCard, EmailCard, MemoryCard, NoteCard, RescheduleCard, RescheduleItem, ScheduleCard, Slot, TaskCard } from '../../store/types'
import { useData } from '../../store/useApp'
import { JobCardView } from '../jobs/JobProgress'
import { executeConfirm } from '../agent/operations'
import { dismissMemory, saveMemory } from '../memory/actions'
import { addIeltsGoal, dayName, discardEmail, executeNote, executeTask, executeReschedule, executeSchedule, findConflict, patchCard, rejectCard, swapSlot, type MessageRef } from './actions'
import { ReminderCardView } from '../reminders/ReminderCard'
import { PlanCardView } from '../agent/PlanCardView'
import { slotLabel as weeklyLabel } from './script'

type ShellState = 'proposal' | 'pending' | 'done' | 'active' | 'muted'

const SHELL: Record<ShellState, string> = {
  proposal: 'border-border-default bg-bg-surface shadow-card',
  pending: 'border-border-default bg-bg-surface shadow-card',
  done: 'border-border-default bg-bg-surface shadow-card',
  active: 'border-border-default bg-bg-surface shadow-card',
  muted: 'border-border-default bg-bg-surface',
}

interface ShellProps {
  state: ShellState
  overline: string
  status?: ReactNode
  title: string
  description?: string
  children?: ReactNode
}

// Ba trạng thái nội dung của MIRA trông giống nhau ở mọi màn (D3 mục 8).
export function StateCard({ state, overline, status, title, description, children }: ShellProps) {
  return (
    <section aria-label={`${overline}: ${title}`} className={cn('rounded-card border p-4', SHELL[state])}>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <p className={cn('t-overline flex items-center gap-1.5', state === 'proposal' || state === 'pending' ? 'text-accent' : state === 'done' ? 'text-success' : 'text-text-secondary')}>
          {state === 'proposal' && <Sparkle size={14} />}
          {state === 'done' && <Check size={14} strokeWidth={3} aria-hidden="true" />}
          {overline}
        </p>
        {state === 'pending' && !status ? (
          <Tag tone="warning">
            <Clock size={14} aria-hidden="true" />
            Đang chờ xác nhận
          </Tag>
        ) : (
          status
        )}
      </div>
      <p className={cn('t-title mt-1', state === 'muted' && 'text-text-secondary')}>{title}</p>
      {description && <p className={cn('t-small mt-1', state === 'proposal' ? 'text-navy-700' : 'text-text-secondary')}>{description}</p>}
      {children}
    </section>
  )
}

const DoneTag = ({ children }: { children: ReactNode }) => (
  <Tag tone="success">
    <Check size={14} aria-hidden="true" />
    {children}
  </Tag>
)

// Nút chia đôi đáy thẻ; phóng chữ lớn thì tự xếp dọc.
export const CardActions = ({ children }: { children: ReactNode }) => <div className="mt-3 flex flex-wrap gap-2 *:min-w-fit *:flex-1 *:basis-20 [&>button]:px-3">{children}</div>

const Row = ({ children }: { children: ReactNode }) => <li className="t-small flex min-h-10 flex-wrap items-center gap-2 rounded-ctl bg-bg-default px-3 py-2 font-medium tabular-nums">{children}</li>

export function RescheduleRows({ items }: { items: RescheduleItem[] }) {
  return (
    <ul className="mt-3 flex flex-col gap-1.5">
      {items.map((item) => (
        <Row key={item.taskId}>
          <span className="min-w-0">{item.title}</span>
          <ArrowRight size={16} className="shrink-0 text-text-secondary" aria-label="dời sang" />
          <span>{dueLabel(item.to)}</span>
        </Row>
      ))}
    </ul>
  )
}

interface ProposalProps {
  content: string
  purpose?: string
  onApprove: (content?: string) => void
  onReject: () => void
}

// Thẻ Đề xuất ghi nhớ, dùng chung cho chat và màn Trí nhớ. Chưa lưu gì cho đến khi người dùng đồng ý.
export function MemoryProposal({ content, purpose, onApprove, onReject }: ProposalProps) {
  const [draft, setDraft] = useState<string | null>(null)
  if (draft !== null) {
    return (
      <StateCard state="proposal" overline="Đề xuất ghi nhớ" title="Chỉnh sửa trước khi lưu">
        <TextareaField label="Nội dung sẽ lưu" className="mt-3" autoFocus rows={2} value={draft} onChange={(event) => setDraft(event.target.value)} />
        <CardActions>
          <Button small disabled={!draft.trim()} onClick={() => onApprove(draft.trim())}>
            Lưu
          </Button>
          <Button variant="secondary" small onClick={() => setDraft(null)}>
            Hủy
          </Button>
        </CardActions>
      </StateCard>
    )
  }
  return (
    <StateCard state="proposal" overline="Đề xuất ghi nhớ" title={content} description={purpose}>
      <CardActions>
        <Button small onClick={() => onApprove()}>
          Đồng ý
        </Button>
        <Button variant="secondary" small onClick={() => setDraft(content)}>
          Chỉnh sửa
        </Button>
        <Button variant="secondary" small onClick={onReject}>
          Từ chối
        </Button>
      </CardActions>
    </StateCard>
  )
}

function MemoryCardView({ card, target }: { card: MemoryCard; target: MessageRef }) {
  const navigate = useNavigate()
  if (card.state === 'dismissed') return <StateCard state="muted" overline="Đã từ chối" title={card.content} description="Mình không lưu điều này." />
  if (card.state === 'deleted') return <StateCard state="muted" overline="Đã xóa" title={card.content} description="Bạn đã xóa ký ức này, mình không dùng nó nữa." />
  if (card.state === 'saved') {
    return (
      <StateCard state="done" overline="Đã ghi nhớ" status={<DoneTag>Đã lưu</DoneTag>} title={card.content} description="Nguồn: Từ cuộc trò chuyện">
        <CardActions>
          <Button variant="secondary" small onClick={() => navigate('/memory')}>
            Xem trong Trí nhớ
          </Button>
        </CardActions>
      </StateCard>
    )
  }
  return <MemoryProposal content={card.content} purpose={card.purpose} onApprove={(content) => saveMemory(target, content ?? card.content)} onReject={() => dismissMemory(target)} />
}

function ScheduleCardView({ card, target }: { card: ScheduleCard; target: MessageRef }) {
  const navigate = useNavigate()
  const calendar = useData((data) => data.connections.calendar)
  const [conflict, setConflict] = useState<{ taken: Slot; replacement?: Slot } | null>(null)
  const { date } = card
  const slotLabel = (slot: Slot) => (date ? `${dueLabel(date)} · ${slot.start}–${slot.end}` : weeklyLabel(slot))

  if (card.state === 'done') {
    return (
      <StateCard state="done" overline="Đã thực hiện" status={<DoneTag>Đã tạo</DoneTag>} title={`${card.slots.length} sự kiện trong ${card.onGoogle ? 'Google Calendar' : 'Lịch của MIRA'}`} description={date ? card.title : `${card.title}, lặp hằng tuần`}>
        <ul className="mt-3 flex flex-col gap-1.5">
          {card.slots.map((slot) => (
            <Row key={slot.id}>
              <CalendarDays size={16} className="shrink-0" aria-hidden="true" />
              {slotLabel(slot)}
            </Row>
          ))}
        </ul>
        <CardActions>
          <Button variant="secondary" small onClick={() => navigate('/space/calendar')}>
            Xem lịch
          </Button>
          {!card.goalId && /ielts/i.test(card.title) && (
            <Button variant="text" small onClick={() => addIeltsGoal(target)}>
              <Plus size={20} />
              Mục tiêu IELTS 6.5
            </Button>
          )}
        </CardActions>
      </StateCard>
    )
  }
  if (card.state === 'rejected') return <StateCard state="muted" overline="Đã từ chối" title={`Lịch “${card.title}”`} description="Mình không tạo gì cả." />

  const move = (id: string, from: 'slots' | 'alternatives', to: 'slots' | 'alternatives') => {
    setConflict(null)
    patchCard(target, 'schedule', (current) => {
      const slot = current[from].find((item) => item.id === id)
      if (!slot) return
      current[from] = current[from].filter((item) => item.id !== id)
      current[to].push(slot)
      current[to].sort((a, b) => a.weekday - b.weekday)
    })
  }

  const confirm = () => {
    const found = findConflict(card.slots, card.alternatives, date)
    if (found) return setConflict(found)
    executeSchedule(target)
  }

  return (
    <StateCard
      state="pending"
      overline="Xem trước"
      title={date ? `Tạo sự kiện “${card.title}”` : `Tạo ${card.slots.length} buổi “${card.title}” lặp hằng tuần`}
      description={calendar ? 'Google Calendar · quyền Calendar' : 'Lịch trong MIRA · không cần quyền ngoài'}
    >
      <ul className="mt-3 flex flex-col gap-1.5">
        {card.slots.map((slot) => (
          <li key={slot.id}>
            <button
              type="button"
              aria-pressed="true"
              title="Chạm để bỏ khung này"
              onClick={() => move(slot.id, 'slots', 'alternatives')}
              className="t-small flex min-h-11 w-full items-center gap-2 rounded-ctl bg-bg-default px-3 text-left font-medium tabular-nums hover:bg-accent-soft"
            >
              <CalendarDays size={16} className="shrink-0" aria-hidden="true" />
              <span className="flex-1">{slotLabel(slot)}</span>
              <Check size={18} className="shrink-0 text-success" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {card.alternatives.length > 0 && (
        <>
          <p className="t-small mt-3 text-text-secondary">Khung khác còn trống</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {card.alternatives.map((slot) => (
              <Chip key={slot.id} className="px-3 tabular-nums" onClick={() => move(slot.id, 'alternatives', 'slots')}>
                <Plus size={16} aria-hidden="true" />
                {slotLabel(slot)}
              </Chip>
            ))}
          </div>
        </>
      )}
      {conflict && (
        <div className="t-small mt-3 rounded-ctl bg-warning-soft p-3 text-warning" role="alert">
          <p className="flex items-start gap-2">
            <CircleAlert size={18} className="mt-px shrink-0" aria-hidden="true" />
            <span>
              {slotLabel(conflict.taken)} vừa có sự kiện khác.
              {conflict.replacement ? ` Mình đề xuất đổi sang ${slotLabel(conflict.replacement)}.` : ' Bạn bỏ khung này rồi xác nhận lại nhé.'}
            </span>
          </p>
          <Button
            variant="secondary"
            small
            className="mt-2"
            onClick={() => {
              if (conflict.replacement) swapSlot(target, conflict.taken.id, conflict.replacement)
              else move(conflict.taken.id, 'slots', 'alternatives')
              setConflict(null)
            }}
          >
            {conflict.replacement ? 'Đổi sang khung này' : 'Bỏ khung này'}
          </Button>
        </div>
      )}
      {card.slots.length === 0 && <p className="t-small mt-3 text-text-secondary">Bạn chọn ít nhất một khung giờ để xác nhận nhé.</p>}
      <CardActions>
        <Button small disabled={card.slots.length === 0} onClick={confirm}>
          Xác nhận
        </Button>
        <Button variant="secondary" small onClick={() => rejectCard(target, 'schedule')}>
          Từ chối
        </Button>
      </CardActions>
    </StateCard>
  )
}

function RescheduleCardView({ card, target }: { card: RescheduleCard; target: MessageRef }) {
  if (card.state === 'rejected') return <StateCard state="muted" overline="Đã từ chối" title="Giữ nguyên kế hoạch" description="Mình không dời việc nào." />
  const done = card.state === 'done'
  const day = dayName(card.items[0]?.to ?? '')
  return (
    <StateCard
      state={done ? 'done' : 'pending'}
      overline={done ? 'Đã thực hiện' : 'Xem trước'}
      status={done ? <DoneTag>Đã dời</DoneTag> : undefined}
      title={done ? `Đã dời ${card.items.length} việc sang ${day}` : `Dời ${card.items.length} việc sang ${day}`}
      description={done ? undefined : 'Việc trong MIRA · không cần quyền ngoài'}
    >
      <RescheduleRows items={card.items} />
      {card.keep && <p className="t-small mt-2 text-text-secondary">Giữ: {card.keep}</p>}
      {!done && (
        <CardActions>
          <Button small onClick={() => executeReschedule(target, card.items)}>
            Xác nhận
          </Button>
          <Button variant="secondary" small onClick={() => rejectCard(target, 'reschedule')}>
            Từ chối
          </Button>
        </CardActions>
      )}
    </StateCard>
  )
}

function NoteCardView({ card, target }: { card: NoteCard; target: MessageRef }) {
  const navigate = useNavigate()
  if (card.state === 'rejected') return <StateCard state="muted" overline="Đã từ chối" title={card.title} description="Mình không tạo ghi chú này." />
  const done = card.state === 'done'
  return (
    <StateCard state={done ? 'done' : 'pending'} overline={done ? 'Đã thực hiện' : 'Xem trước'} status={done ? <DoneTag>Đã tạo</DoneTag> : undefined} title={done ? card.title : 'Tạo 1 ghi chú'} description={done ? undefined : 'Ghi chú trong MIRA · không cần quyền ngoài'}>
      <p className="t-small mt-3 whitespace-pre-line rounded-ctl bg-bg-default px-3 py-2">{card.body}</p>
      <CardActions>
        {done ? (
          <Button variant="secondary" small onClick={() => navigate(`/space/notes/${card.noteId}`)}>
            Xem ghi chú
          </Button>
        ) : (
          <>
            <Button small onClick={() => executeNote(target)}>
              Xác nhận
            </Button>
            <Button variant="secondary" small onClick={() => rejectCard(target, 'note')}>
              Từ chối
            </Button>
          </>
        )}
      </CardActions>
    </StateCard>
  )
}

function TaskCardView({ card, target }: { card: TaskCard; target: MessageRef }) {
  const navigate = useNavigate()
  if (card.state === 'rejected') return <StateCard state="muted" overline="Đã từ chối" title={card.title} description="Mình không thêm việc này." />
  const done = card.state === 'done'
  const when = [card.due ? dueLabel(card.due) : 'Chưa có hạn', card.time].filter(Boolean).join(' · ')
  return (
    <StateCard state={done ? 'done' : 'pending'} overline={done ? 'Đã thực hiện' : 'Xem trước'} status={done ? <DoneTag>Đã thêm</DoneTag> : undefined} title={card.title} description={`Việc trong MIRA · ${when}${card.priority === 'Cao' ? ' · Quan trọng' : ''}`}>
      <CardActions>
        {done ? (
          <Button variant="secondary" small onClick={() => navigate(card.taskId ? `/space/tasks/${card.taskId}` : '/space/tasks')}>
            Xem việc
          </Button>
        ) : (
          <>
            <Button small onClick={() => executeTask(target)}>
              Xác nhận
            </Button>
            <Button variant="secondary" small onClick={() => rejectCard(target, 'task')}>
              Từ chối
            </Button>
          </>
        )}
      </CardActions>
    </StateCard>
  )
}

// Xóa, thêm mục tiêu, đổi giờ… chuẩn bị từ một câu nhắn.
function ConfirmCardView({ card, target }: { card: ConfirmCard; target: MessageRef }) {
  if (card.state === 'rejected') return <StateCard state="muted" overline="Đã từ chối" title={card.title} description="Mình giữ nguyên như cũ." />
  const done = card.state === 'done'
  return (
    <StateCard state={done ? 'done' : 'pending'} overline={done ? 'Đã thực hiện' : 'Xem trước'} status={done ? <DoneTag>Xong</DoneTag> : undefined} title={card.title} description={done ? undefined : card.description}>
      {!done && (
        <CardActions>
          <Button small onClick={() => executeConfirm(target)}>
            Xác nhận
          </Button>
          <Button variant="secondary" small onClick={() => rejectCard(target, 'confirm')}>
            Từ chối
          </Button>
        </CardActions>
      )}
    </StateCard>
  )
}

function EmailCardView({ card, target, onRequest }: { card: EmailCard; target: MessageRef; onRequest: () => void }) {
  if (card.state === 'sent') {
    return (
      <StateCard state="done" overline="Đã thực hiện" status={<DoneTag>Đã gửi {card.sentAt}</DoneTag>} title={card.subject} description={`Tới: ${card.to}`}>
        <p className="t-small mt-3 whitespace-pre-line rounded-ctl bg-bg-default px-3 py-2">{card.body}</p>
        <p className="t-caption mt-2 text-text-secondary">Không thể hoàn tác</p>
      </StateCard>
    )
  }

  if (card.state === 'discarded') return <StateCard state="muted" overline="Đã bỏ nháp" title={card.subject} description="Mình không gửi email này." />

  const edit = (key: 'to' | 'subject' | 'body') => (event: { target: { value: string } }) =>
    patchCard(target, 'email', (current) => {
      current[key] = event.target.value
      if (key === 'to') current.toError = undefined
    })

  const send = () => {
    if (!isEmail(card.to)) {
      patchCard(target, 'email', (current) => {
        current.toError = 'Email người nhận chưa đúng dạng. Ví dụ: thay@truong.edu.vn'
      })
      return
    }
    onRequest()
  }

  return (
    <StateCard state="pending" overline="Nháp email" title="Gửi email qua Gmail" description="Gmail · quyền gửi email">
      <div className="mt-3 flex flex-col gap-3">
        <Field label="Tới" type="email" placeholder="Nhập email người nhận" value={card.to} error={card.toError} onChange={edit('to')} />
        <Field label="Tiêu đề" value={card.subject} onChange={edit('subject')} />
        <TextareaField label="Nội dung" rows={7} value={card.body} onChange={edit('body')} />
      </div>
      {card.state === 'cancelled' && <p className="t-small mt-2 text-text-secondary">Chưa gửi, bản nháp vẫn ở đây.</p>}
      {card.state === 'failed' && (
        <p className="t-small mt-2 flex items-start gap-1.5 text-danger" role="alert">
          <CircleAlert size={18} className="mt-px shrink-0" aria-hidden="true" />
          Chưa gửi được email. Bạn kiểm tra kết nối rồi gửi lại nhé.
        </p>
      )}
      <CardActions>
        <Button small onClick={send}>
          <Mail size={18} />
          {card.state === 'failed' ? 'Gửi lại' : 'Gửi'}
        </Button>
        <Button variant="secondary" small onClick={() => discardEmail(target)}>
          Bỏ nháp
        </Button>
      </CardActions>
    </StateCard>
  )
}

export function CardView({ card, target, onRequest }: { card: Card; target: MessageRef; onRequest: () => void }) {
  switch (card.kind) {
    case 'memory':
      return <MemoryCardView card={card} target={target} />
    case 'schedule':
      return <ScheduleCardView card={card} target={target} />
    case 'reschedule':
      return <RescheduleCardView card={card} target={target} />
    case 'note':
      return <NoteCardView card={card} target={target} />
    case 'email':
      return <EmailCardView card={card} target={target} onRequest={onRequest} />
    case 'job':
      return <JobCardView card={card} target={target} />
    case 'task':
      return <TaskCardView card={card} target={target} />
    case 'confirm':
      return <ConfirmCardView card={card} target={target} />
    case 'reminder':
      return <ReminderCardView reminderId={card.reminderId} first={card.first} />
    case 'plan':
      return <PlanCardView card={card} target={target} />
  }
}
