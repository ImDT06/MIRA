import { Search } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { LogoMark } from '../components/Logo'
import { IconButton } from '../components/ui/Button'
import { cn } from '../lib/utils'
import { useData } from '../store/useApp'
import { useSim } from '../store/useSim'
import { NAV } from './nav'

// Tab đang chọn có ba dấu hiệu: nền lavender quanh icon, icon đậm hơn, nhãn SemiBold navy.
function Items({ vertical }: { vertical?: boolean }) {
  const { pathname } = useLocation()
  const unread = useData((data) => data.conversations.some((conversation) => conversation.unread))
  return NAV.map(({ to, label, icon: Icon, match }) => {
    const active = match(pathname)
    const dot = to === '/chat' && unread
    return (
      <Link
        key={to}
        to={to}
        aria-current={active ? 'page' : undefined}
        className={cn('group flex flex-col items-center justify-center gap-0.5 rounded-ctl', vertical ? 'min-h-16 w-full' : 'h-[54px] min-w-0 flex-1')}
      >
        <span className={cn('relative inline-flex h-[30px] w-[52px] items-center justify-center rounded-full transition-colors duration-150 ease-out', active ? 'bg-accent-soft text-accent-strong' : 'text-text-secondary group-hover:bg-bg-muted')}>
          <Icon size={22} strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
          {dot && <span role="img" aria-label="Có tin mới" className="absolute right-2.5 top-0.5 size-2.5 rounded-full border-2 border-bg-surface bg-accent-icon" />}
        </span>
        <span className={cn('t-tab max-w-full truncate', active ? 'font-semibold text-text-primary' : 'text-text-secondary')}>{label}</span>
      </Link>
    )
  })
}

export function TabBar() {
  return (
    <nav aria-label="Điều hướng chính" className="flex shrink-0 border-t border-border-default bg-bg-surface px-1 pb-[var(--safe-bottom)] md:hidden">
      <Items />
    </nav>
  )
}

// Màn rộng: thanh tab chuyển thành thanh điều hướng dọc bên trái (D2.1.1 mục 4).
export function NavRail() {
  return (
    <nav aria-label="Điều hướng chính" className="hidden w-[88px] shrink-0 flex-col items-center gap-1 border-r border-border-default bg-bg-surface px-1 py-4 md:flex">
      <LogoMark size={36} className="mb-4" />
      <Items vertical />
      <IconButton label="Tìm nhanh (Ctrl K)" className="mt-auto" onClick={() => useSim.getState().set({ paletteOpen: true })}>
        <Search size={20} />
      </IconButton>
    </nav>
  )
}
