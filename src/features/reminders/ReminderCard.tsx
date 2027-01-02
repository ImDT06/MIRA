import { Bell, BellOff, BellRing, Check, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, IconButton } from '../../components/ui/Button'
import { cn } from '../../lib/utils'
import { useData } from '../../store/useApp'
import type { Reminder } from '../../store/types'
import { canNotify } from './callOut'
import { cancelReminder, finishReminder, nameOf, snoozeReminder } from './reminders'
import { clockOf, dayOf, leftLabel } from './when'

const useNow = (active: boolean) => {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

const RADIUS = 20
const LENGTH = 2 * Math.PI * RADIUS

// Vòng quanh chuông vơi dần tới giờ nhắc. Con số bên cạnh mới là thông tin chính.
function Dial({ reminder, now }: { reminder: Reminder; now: number }) {
  const total = Date.parse(reminder.at) - Date.parse(reminder.setAt)
  const left = Math.min(1, Math.max(0, (Date.parse(reminder.at) - now) / Math.max(total, 1)))
  return (
    <span aria-hidden="true" className="relative inline-flex size-11 shrink-0 items-center justify-center text-accent">
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90">
        <circle cx="22" cy="22" r={RADIUS} fill="none" strokeWidth="3" className="stroke-accent-soft" />
        <circle cx="22" cy="22" r={RADIUS} fill="none" strokeWidth="3" strokeLinecap="round" stroke="currentColor" strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - left)} className="transition-[stroke-dashoffset] duration-1000 ease-linear" />
      </svg>
      <Bell size={18} />
    </span>
  )
}

const Left = ({ reminder, now }: { reminder: Reminder; now: number }) => (
  <>
    {[clockOf(reminder.at), dayOf(reminder.at)].filter(Boolean).join(' ')} · còn {leftLabel(Date.parse(reminder.at) - now)}
  </>
)

// Xin quyền đúng lúc cần: sau khi vừa đặt một lời nhắc, không hỏi ngay khi mở app.
function AskPermission() {
  const [permission, setPermission] = useState(() => (canNotify() ? Notification.permission : 'denied'))
  if (permission === 'granted') return null
  return (
    <p className="t-small mt-3 flex flex-wrap items-center gap-x-2 -mb-1 border-t border-border-default pt-3 text-text-secondary">
      <span className="min-w-0 flex-1 basis-48">MIRA cần đang mở để nhắc đúng giờ. Lỡ đóng thì mở lại mình nhắc bù.</span>
      {permission === 'default' && (
        <button type="button" className="t-small press min-h-11 font-medium text-accent" onClick={() => void Notification.requestPermission().then(setPermission)}>
          Báo cả khi ở tab khác
        </button>
      )}
    </p>
  )
}

export function ReminderCardView({ reminderId, first }: { reminderId: string; first?: boolean }) {
  const reminder = useData((data) => data.reminders.find((item) => item.id === reminderId))
  const now = useNow(reminder?.state === 'waiting')
  const title = reminder?.title ?? 'Lời nhắc'
  if (!reminder || reminder.state === 'cancelled' || reminder.state === 'done') {
    const done = reminder?.state === 'done'
    const Icon = done ? Check : BellOff
    return (
      <section aria-label={`${done ? 'Đã xong' : 'Đã bỏ nhắc'}: ${title}`} className="flex items-center gap-3 rounded-card border border-border-default p-4 text-text-secondary">
        <Icon size={20} className={cn('shrink-0', done && 'text-success')} aria-hidden="true" />
        <p className="t-body min-w-0 flex-1">{title}</p>
        <span className={cn('t-small', done && 'text-success')}>{done ? 'Đã xong' : 'Đã bỏ nhắc'}</span>
      </section>
    )
  }
  const ringing = reminder.state === 'ringing'
  return (
    <section aria-label={`${ringing ? 'Tới giờ' : 'Sẽ nhắc'}: ${title}`} className="rounded-card border border-border-default bg-bg-surface p-4 shadow-card">
      <div className="flex items-center gap-3">
        {ringing ? (
          <span aria-hidden="true" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <BellRing size={20} />
          </span>
        ) : (
          <Dial reminder={reminder} now={now} />
        )}
        <div className="min-w-0 flex-1">
          <p className="t-title">{title}</p>
          <p className="t-small tabular-nums text-text-secondary">{ringing ? 'Tới giờ rồi' : <Left reminder={reminder} now={now} />}</p>
        </div>
        {!ringing && (
          <IconButton label={`Bỏ nhắc ${nameOf(reminder)}`} className="-mr-2" onClick={() => cancelReminder(reminder.id)}>
            <X size={20} />
          </IconButton>
        )}
      </div>
      {!ringing && first && <AskPermission />}
    </section>
  )
}

// Trang chủ: những lời nhắc MIRA đang giữ, để người dùng khỏi phải nhớ là mình đã dặn gì.
export function UpcomingReminders() {
  const reminders = useData((data) => data.reminders)
  const waiting = reminders.filter((item) => item.state === 'waiting').sort((a, b) => a.at.localeCompare(b.at))
  const now = useNow(waiting.length > 0)
  if (!waiting.length) return null
  return (
    <section aria-labelledby="reminders-heading" className="mt-6">
      <h2 id="reminders-heading" className="t-title">
        MIRA sẽ nhắc
      </h2>
      <ul className="mt-2 flex flex-col gap-1">
        {waiting.slice(0, 3).map((reminder) => (
          <li key={reminder.id} className="flex items-center gap-3">
            <Dial reminder={reminder} now={now} />
            <div className="min-w-0 flex-1 py-1.5">
              <p className="t-body truncate">{reminder.title}</p>
              <p className="t-small tabular-nums text-text-secondary">
                <Left reminder={reminder} now={now} />
              </p>
            </div>
            <IconButton label={`Bỏ nhắc ${nameOf(reminder)}`} className="-mr-3" onClick={() => cancelReminder(reminder.id)}>
              <X size={18} />
            </IconButton>
          </li>
        ))}
      </ul>
      {waiting.length > 3 && <p className="t-small mt-1 text-text-secondary">Còn {waiting.length - 3} lời nhắc nữa, hỏi “có nhắc gì không” để xem hết.</p>}
    </section>
  )
}

const SNOOZE = [
  { label: '10 phút nữa', minutes: 10 },
  { label: '1 tiếng nữa', minutes: 60 },
]

export const SnoozeButtons = ({ id }: { id: string }) => (
  <div className="mt-3 flex flex-wrap gap-2 *:flex-1 *:whitespace-nowrap [&>button]:px-3">
    <Button small onClick={() => finishReminder(id)}>
      Xong
    </Button>
    {SNOOZE.map(({ label, minutes }) => (
      <Button key={label} variant="secondary" small onClick={() => snoozeReminder(id, minutes)}>
        {label}
      </Button>
    ))}
  </div>
)
