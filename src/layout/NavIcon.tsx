import { cn } from '../lib/utils'

export type NavIconName = 'chat' | 'tasks' | 'calendar'

// Icon điều hướng có hai trạng thái: chưa chọn là nét viền, đang chọn thì được tô đặc từ giữa ra
// và chi tiết bên trong (dòng chữ, dấu tích, vạch lịch) đổi sang màu nền như được khoét ra.
// Chuyển động nằm ở .nav-icon trong index.css. Nền phía sau khi đang chọn phải là bg-muted.
const SHAPE = {
  chat: <path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" />,
  tasks: <rect x="3" y="3" width="18" height="18" rx="5" />,
  calendar: <rect x="3" y="4" width="18" height="17.5" rx="4.5" />,
}

const DETAIL = {
  chat: (
    <>
      <path className="nav-icon-draw nav-icon-only" pathLength={1} d="M8 10.2h8" />
      <path className="nav-icon-draw nav-icon-only" pathLength={1} d="M8 14h5" />
    </>
  ),
  tasks: <path className="nav-icon-draw" pathLength={1} d="m8.3 12.3 2.6 2.6 4.9-5.4" />,
  calendar: (
    <>
      <path d="M4 10h16" />
      <path d="M15.6 15.8h.01" strokeWidth={3} />
    </>
  ),
}

export function NavIcon({ name, active, size = 24 }: { name: NavIconName; active: boolean; size?: number }) {
  return (
    <svg className={cn('nav-icon', active && 'nav-icon-on')} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g className="nav-icon-fill" fill="currentColor">
        {SHAPE[name]}
      </g>
      {SHAPE[name]}
      {name === 'calendar' && <path d="M8 2v4M16 2v4" />}
      <g className="nav-icon-detail">{DETAIL[name]}</g>
    </svg>
  )
}
