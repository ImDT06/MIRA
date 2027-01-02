import { Bell, Bookmark, CircleAlert, ListTodo, type LucideIcon, MessageCircle, ShieldCheck, Zap } from 'lucide-react'
import { useNavigate } from 'react-router'
import { IconTile, TILE_TEXT, type TileTone } from '../../components/IconTile'
import { MiraOrb } from '../../components/MiraOrb'
import { GroupHeading } from '../../components/SourceTag'
import { Button } from '../../components/ui/Button'
import { Card, EmptyState } from '../../components/ui/Controls'
import { Screen } from '../../layout/Screen'
import { addDays, cn, fromMinutes, longDate, toISODate } from '../../lib/utils'
import { updateData, useData } from '../../store/useApp'
import type { AppNotification } from '../../store/types'

// Mỗi loại một màu và một tên, để nhìn lướt là biết cái nào là cái nào. Tin MIRA nhắn thì mang chính quả cầu MIRA.
const KINDS: Record<AppNotification['kind'], { label: string; icon: LucideIcon; tone: TileTone }> = {
  message: { label: 'MIRA nhắn', icon: MessageCircle, tone: 'accent' },
  reminder: { label: 'Nhắc hẹn', icon: Bell, tone: 'coral' },
  job: { label: 'MIRA làm xong', icon: ListTodo, tone: 'teal' },
  workflow: { label: 'Tự động hóa', icon: Zap, tone: 'blue' },
  memory: { label: 'Trí nhớ', icon: Bookmark, tone: 'accent' },
  permission: { label: 'Quyền truy cập', icon: ShieldCheck, tone: 'amber' },
  error: { label: 'Cần xem lại', icon: CircleAlert, tone: 'danger' },
}

const markRead = (id?: string) =>
  updateData((data) => {
    for (const item of data.notifications) if (!id || item.id === id) item.read = true
  })

// Biểu tượng và nội dung đã nói đủ, nên bỏ phần chữ lặp lại ở mọi dòng.
const shortTitle = ({ kind, title }: AppNotification) => (kind === 'workflow' ? title.replace(/ đã sẵn sàng$/, '') : kind === 'memory' ? title.replace(/^MIRA vừa ghi nhớ/, 'Vừa ghi nhớ') : kind === 'job' ? title.replace(/ đã sẵn sàng$/, '') : title.replace(/^MIRA nhắn: /, ''))

const timeOf = (iso: string) => {
  const date = new Date(iso)
  return fromMinutes(date.getHours() * 60 + date.getMinutes())
}

const dayTitle = (day: string, at: string) => (day === addDays(0) ? 'Hôm nay' : day === addDays(-1) ? 'Hôm qua' : longDate(new Date(at)))

function groupByDay(items: AppNotification[]) {
  const days = new Map<string, AppNotification[]>()
  for (const item of [...items].sort((a, b) => b.at.localeCompare(a.at))) {
    const day = toISODate(new Date(item.at))
    days.set(day, [...(days.get(day) ?? []), item])
  }
  return [...days]
}

function Row({ item, first, onOpen }: { item: AppNotification; first: boolean; onOpen: () => void }) {
  const { label, icon, tone } = KINDS[item.kind]
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full gap-3 pl-4 text-left transition-colors hover:bg-bg-muted/60 active:bg-bg-muted">
        <span className="mt-3.5 shrink-0">{item.kind === 'message' ? <MiraOrb size={36} /> : <IconTile icon={icon} tone={tone} />}</span>
        <span className={cn('min-w-0 flex-1 border-t py-3 pr-4', first ? 'border-transparent' : 'border-border-default')}>
          <span className="flex items-center gap-2">
            {!item.read && <span className="sr-only">Chưa đọc: </span>}
            <span className={cn('t-caption min-w-0 flex-1 truncate', TILE_TEXT[tone])}>{label}</span>
            <time dateTime={item.at} className="t-caption shrink-0 font-normal tabular-nums text-text-secondary">
              {timeOf(item.at)}
            </time>
            <span aria-hidden="true" className={cn('-mr-1 size-2 shrink-0 rounded-full bg-coral transition-[scale,opacity] duration-200', item.read && 'hidden')} />
          </span>
          <span className={cn('t-title mt-0.5 block', item.read && 'font-normal')}>{shortTitle(item)}</span>
          <span className="t-small mt-0.5 line-clamp-2 text-text-secondary">{item.body}</span>
        </span>
      </button>
    </li>
  )
}

// S26
export function NotificationsPage() {
  const navigate = useNavigate()
  const notifications = useData((data) => data.notifications)
  const enabled = useData((data) => data.settings.notifications)
  const unread = notifications.some((item) => !item.read)

  return (
    <Screen
      title="Thông báo"
      back="/"
      actions={
        unread && (
          <button type="button" aria-label="Đánh dấu đã đọc hết" onClick={() => markRead()} className="t-small press inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-2 font-medium text-accent hover:bg-bg-muted">
            Đọc hết
          </button>
        )
      }
    >
      {!enabled && <p className="t-small rounded-ctl bg-bg-muted px-4 py-3">Bạn đang tắt thông báo. Kết quả tự động hóa vẫn nằm trong Lịch sử chạy.</p>}
      {notifications.length === 0 ? (
        <EmptyState icon={<Bell />} text="Chưa có thông báo nào. Bản tin và kết quả tự động hóa sẽ hiện ở đây." action={<Button onClick={() => navigate('/me/automation')}>Xem Tự động hóa</Button>} />
      ) : (
        <div className="-mt-3 flex flex-col gap-2">
          {groupByDay(notifications).map(([day, items]) => (
            <section key={day} aria-labelledby={`day-${day}`}>
              <GroupHeading id={`day-${day}`} title={dayTitle(day, items[0].at)} />
              <Card className="mt-1 overflow-hidden">
                <ul>
                  {items.map((item, index) => (
                    <Row
                      key={item.id}
                      item={item}
                      first={index === 0}
                      onOpen={() => {
                        markRead(item.id)
                        navigate(item.to)
                      }}
                    />
                  ))}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}
    </Screen>
  )
}
