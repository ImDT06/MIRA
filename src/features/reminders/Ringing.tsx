import { X } from 'lucide-react'
import { MiraOrb } from '../../components/MiraOrb'
import { IconButton } from '../../components/ui/Button'
import { usePresence } from '../../lib/motion'
import { cn } from '../../lib/utils'
import { useAccount } from '../../store/useApp'
import type { Reminder } from '../../store/types'
import { useRef } from 'react'
import { SnoozeButtons } from './ReminderCard'
import { cancelReminder, nameOf } from './reminders'
import { clockOf } from './when'

// Tới giờ, MIRA gọi từ mép trên ở bất kỳ màn nào. Không cướp con trỏ đang gõ, không tự biến mất:
// chờ người dùng bấm, hoặc nhắn “xong”, “tí nữa”.
export function Ringing() {
  const ringing = useAccount()?.data.reminders.filter((item) => item.state === 'ringing') ?? []
  const last = useRef<Reminder | undefined>(undefined)
  const { mounted, leaving } = usePresence(ringing.length > 0, 200)
  if (ringing[0]) last.current = ringing[0]
  const reminder = ringing[0] ?? last.current
  if (!mounted || !reminder) return null
  const name = nameOf(reminder)
  const late = Date.parse(reminder.setAt) && Date.now() - Date.parse(reminder.at) > 90_000
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[58] flex justify-center px-3 pt-[calc(var(--safe-top)+8px)]">
      <section role="alert" inert={leaving} key={reminder.id} className={cn('pointer-events-auto w-full max-w-[440px] rounded-card border border-border-default bg-bg-surface p-4 shadow-float', leaving ? 'call-out' : 'call-in')}>
        <div className="flex items-start gap-3">
          <span className="call-orb shrink-0 rounded-full">
            <MiraOrb size={44} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-small text-text-secondary">
              {late ? `Bạn dặn lúc ${clockOf(reminder.at)}` : 'MIRA nhắc bạn'}
              {ringing.length > 1 && ` · còn ${ringing.length - 1} lời nhắc nữa`}
            </p>
            <p className="t-title">{name ? (late ? reminder.title : `Tới giờ ${name} rồi`) : 'Tới giờ bạn dặn rồi'}</p>
          </div>
          <IconButton label="Khỏi nhắc nữa" className="-mr-2 -mt-2" onClick={() => cancelReminder(reminder.id)}>
            <X size={20} />
          </IconButton>
        </div>
        <SnoozeButtons id={reminder.id} />
      </section>
    </div>
  )
}
