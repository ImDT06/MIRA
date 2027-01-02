import { ChevronRight, FlaskConical, History, ListTodo, Plug, Settings, Zap, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Card } from '../../components/ui/Controls'
import { cn } from '../../lib/utils'
import { TONE_SOFT, type DataTone } from '../../lib/tones'
import { Screen } from '../../layout/Screen'
import { useAccount, useData } from '../../store/useApp'
import { useSim } from '../../store/useSim'
import { useWorkSummary } from '../jobs/summary'

function RowBody({ icon: Icon, title, description, tone }: { icon: LucideIcon; title: string; description: string; tone?: DataTone }) {
  return (
    <>
      <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-ctl', tone ? TONE_SOFT[tone] : 'bg-bg-muted text-text-primary')} aria-hidden="true">
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-title block">{title}</span>
        <span className="t-small block text-text-secondary">{description}</span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-text-secondary" aria-hidden="true" />
    </>
  )
}

const ROW = 'flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left hover:bg-bg-muted/60'

// S20
export function MePage() {
  const account = useAccount()
  const workflows = useData((data) => data.workflows)
  const connections = useData((data) => data.connections)
  const activity = useData((data) => data.activity)
  const personality = useData((data) => data.settings.personality)

  const { running, waiting } = useWorkSummary()

  const granted = [connections.calendar && 'Calendar', connections.gmail && 'Gmail'].filter(Boolean)
  const rows = [
    { to: '/me/jobs', icon: ListTodo, tone: 'blue' as DataTone, title: 'MIRA đang làm', description: running || waiting ? `${running} việc đang chạy, ${waiting} mục chờ bạn` : 'Chưa có việc nào' },
    { to: '/me/automation', icon: Zap, tone: 'amber' as DataTone, title: 'Tự động hóa', description: `${workflows.filter((workflow) => workflow.enabled).length} trên ${workflows.length} mẫu đang bật` },
    { to: '/me/connections', icon: Plug, tone: 'teal' as DataTone, title: 'Kết nối & quyền', description: granted.length ? `Đang bật ${granted.join(' và ')}` : 'Chưa bật quyền nào' },
    { to: '/me/activity', icon: History, tone: 'coral' as DataTone, title: 'Nhật ký', description: activity.length ? `MIRA đã làm ${activity.length} việc` : 'MIRA chưa làm việc nào' },
    { to: '/me/settings', icon: Settings, title: 'Cài đặt', description: `Tính cách ${personality.toLowerCase()}, thông báo, riêng tư` },
  ]

  return (
    <Screen title="Tôi">
      <Card className="flex items-center gap-3 p-4">
        <span className="t-h2 inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-strong" aria-hidden="true">
          {account?.name.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="t-h2 truncate">{account?.name}</p>
          <p className="t-small truncate text-text-secondary">{account?.email}</p>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <ul className="divide-y divide-border-default">
          {rows.map(({ to, ...row }) => (
            <li key={to}>
              <Link to={to} className={ROW}>
                <RowBody {...row} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      {/* Lối vào công cụ trình diễn, không thuộc thiết kế sản phẩm. */}
      <Card className="mt-3 overflow-hidden">
        <button type="button" className={ROW} onClick={() => useSim.getState().set({ demoOpen: true })}>
          <RowBody icon={FlaskConical} title="Bảng điều khiển demo" description="Chạy thử các luồng F1 đến F9, N1 và N2" />
        </button>
      </Card>
    </Screen>
  )
}
