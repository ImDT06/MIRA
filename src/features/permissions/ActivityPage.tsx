import { History, Undo2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Card, EmptyState } from '../../components/ui/Controls'
import { Screen } from '../../layout/Screen'
import { cn, dueLabel, toISODate } from '../../lib/utils'
import { useData } from '../../store/useApp'
import type { Activity } from '../../store/types'
import { undoActivity } from '../chat/actions'

const clock = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })

function UndoCell({ entry, calendar }: { entry: Activity; calendar: boolean }) {
  if (entry.undone) return <span className="t-small text-text-secondary">Đã hoàn tác</span>
  if (entry.irreversible || !entry.undo) return <span className="t-small text-text-secondary">Không thể hoàn tác</span>
  // Quyền đã bị thu hồi thì MIRA không còn được chạm vào lịch Google.
  if (entry.permission === 'Google Calendar' && !calendar) return <span className="t-small text-text-secondary">Bật quyền Calendar để hoàn tác</span>
  return (
    <Button variant="text" small className="-mr-3" onClick={() => undoActivity(entry)}>
      <Undo2 size={18} />
      Hoàn tác
      <span className="sr-only">: {entry.text}</span>
    </Button>
  )
}

// S25
export function ActivityPage() {
  const navigate = useNavigate()
  const activity = useData((data) => data.activity)
  const calendar = useData((data) => data.connections.calendar)

  const days = new Map<string, Activity[]>()
  for (const entry of activity) {
    const label = dueLabel(toISODate(new Date(entry.at)))
    days.set(label, [...(days.get(label) ?? []), entry])
  }

  return (
    <Screen title="Nhật ký" back="/me">
      {activity.length === 0 ? (
        <EmptyState icon={<History />} text="MIRA chưa làm việc nào thay bạn. Mọi việc MIRA làm sẽ được ghi lại ở đây." action={<Button onClick={() => navigate('/chat')}>Trò chuyện với MIRA</Button>} />
      ) : (
        <>
          <p className="t-body text-text-secondary">Mọi việc MIRA đã làm sau khi bạn xác nhận.</p>
          {[...days].map(([label, entries]) => (
            <section key={label} aria-label={label}>
              <h2 className="t-caption mb-1.5 text-text-secondary">{label}</h2>
              <Card className="px-4">
                <ul className="divide-y divide-border-default">
                  {entries.map((entry) => (
                    <li key={entry.id} className={cn('flex min-h-14 flex-wrap items-center justify-between gap-x-3 py-2', entry.undone && 'text-text-secondary')}>
                      <div className="min-w-0 flex-1 basis-44">
                        <p className="t-title">{entry.text}</p>
                        <p className="t-small tabular-nums text-text-secondary">
                          {clock(entry.at)} · {entry.permission}
                        </p>
                      </div>
                      <UndoCell entry={entry} calendar={calendar} />
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          ))}
        </>
      )}
    </Screen>
  )
}
