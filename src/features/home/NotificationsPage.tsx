import { Bell, Bookmark, CheckCheck, CircleAlert, ListTodo, type LucideIcon, MessageCircle, ShieldCheck, Zap } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Card, EmptyState } from '../../components/ui/Controls'
import { IconButton } from '../../components/ui/Button'
import { Screen } from '../../layout/Screen'
import { cn, dateTimeLabel } from '../../lib/utils'
import { updateData, useData } from '../../store/useApp'
import type { AppNotification } from '../../store/types'

const ICONS: Record<AppNotification['kind'], LucideIcon> = { workflow: Zap, memory: Bookmark, permission: ShieldCheck, error: CircleAlert, message: MessageCircle, job: ListTodo }

const markRead = (id?: string) =>
  updateData((data) => {
    for (const item of data.notifications) if (!id || item.id === id) item.read = true
  })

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
          <IconButton label="Đánh dấu đã đọc hết" onClick={() => markRead()}>
            <CheckCheck size={20} />
          </IconButton>
        )
      }
    >
      {!enabled && <p className="t-small rounded-ctl bg-bg-muted px-4 py-3">Bạn đang tắt thông báo. Kết quả tự động hóa vẫn nằm trong Lịch sử chạy.</p>}
      {notifications.length === 0 ? (
        <EmptyState icon={<Bell />} text="Chưa có thông báo nào. Bản tin và kết quả tự động hóa sẽ hiện ở đây." action={<Button onClick={() => navigate('/me/automation')}>Xem Tự động hóa</Button>} />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border-default">
            {notifications.map((item) => {
              const Icon = ICONS[item.kind]
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-bg-muted/60"
                    onClick={() => {
                      markRead(item.id)
                      navigate(item.to)
                    }}
                  >
                    <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-ctl', item.kind === 'error' ? 'bg-danger-soft text-danger' : 'bg-bg-muted text-text-primary')} aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('t-title block', item.read && 'font-normal')}>{item.title}</span>
                      <span className="t-small block text-text-secondary">{item.body}</span>
                      <span className="t-caption mt-0.5 block text-text-secondary">{dateTimeLabel(item.at)}</span>
                    </span>
                    {!item.read && <span role="img" aria-label="Chưa đọc" className="mt-1.5 size-2.5 shrink-0 rounded-full bg-coral" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </Screen>
  )
}
