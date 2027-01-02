import * as Tooltip from '@radix-ui/react-tooltip'
import { Search } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { LogoMark } from '../components/Logo'
import { IconButton } from '../components/ui/Button'
import { cn } from '../lib/utils'
import { useData } from '../store/useApp'
import { useSim } from '../store/useSim'
import { NAV } from './nav'

// Thanh tab chỉ có icon. Tên mục không hiện ra nhưng vẫn có trong aria-label (trình đọc màn hình)
// và tooltip khi rê chuột hoặc focus bằng bàn phím.
// Tab đang chọn: nền tím nhạt quanh icon, icon tím và đậm hơn.
function Items({ vertical }: { vertical?: boolean }) {
  const { pathname } = useLocation()
  const unread = useData((data) => data.conversations.some((conversation) => conversation.unread))
  return NAV.map(({ to, label, icon: Icon, match }) => {
    const active = match(pathname)
    const dot = to === '/chat' && unread
    return (
      <Tooltip.Root key={to}>
        <Tooltip.Trigger asChild>
          <Link
            to={to}
            aria-label={dot ? `${label}, có tin mới` : label}
            aria-current={active ? 'page' : undefined}
            className={cn('group flex items-center justify-center rounded-ctl', vertical ? 'h-14 w-full' : 'h-14 min-w-0 flex-1')}
          >
            <span
              className={cn(
                'relative inline-flex h-9 w-14 items-center justify-center rounded-full transition-colors duration-150 ease-out',
                active ? 'bg-accent-soft text-accent' : 'text-text-secondary group-hover:bg-bg-muted group-hover:text-text-primary',
              )}
            >
              <Icon size={24} strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
              {dot && <span aria-hidden="true" className="absolute right-3 top-1 size-2.5 rounded-full border-2 border-bg-surface bg-accent" />}
            </span>
          </Link>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side={vertical ? 'right' : 'top'}
            sideOffset={6}
            collisionPadding={8}
            className="t-caption pointer-events-none z-[80] rounded-tag bg-snack-bg px-2 py-1 text-snack-text shadow-float"
          >
            {label}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    )
  })
}

// Thanh tab nổi hình viên thuốc. Một viên nén lớn trượt ngang tới tab đang chọn; chỉ icon của tab đó tô tím.
export function TabBar({ hidden = false }: { hidden?: boolean }) {
  const { pathname } = useLocation()
  const unread = useData((data) => data.conversations.some((conversation) => conversation.unread))
  const activeIndex = NAV.findIndex(({ match }) => match(pathname))
  return (
    // Nền trong suốt, nội dung cuộn bên dưới; một lớp chuyển màu mờ dần về màu nền ở đáy màn hình giữ thanh dễ đọc.
    <div inert={hidden} aria-hidden={hidden || undefined} className={cn('pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-linear-to-t from-bg-default from-35% via-bg-default/70 to-transparent px-4 pb-[calc(var(--safe-bottom)+10px)] pt-10 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] md:hidden', hidden && 'translate-y-full opacity-0')}>
      <nav aria-label="Điều hướng chính" className="pointer-events-auto relative mx-auto flex h-16 max-w-[420px] rounded-full bg-bg-surface/85 p-1.5 shadow-float backdrop-blur-xl">
        {activeIndex >= 0 && (
          <span
            aria-hidden="true"
            className="tab-pill absolute inset-y-1.5 left-1.5 rounded-full bg-bg-muted"
            style={{ width: `calc((100% - 12px) / ${NAV.length})`, transform: `translateX(${activeIndex * 100}%)` }}
          />
        )}
        {NAV.map(({ to, label, icon: Icon }, index) => {
          const active = index === activeIndex
          const dot = to === '/chat' && unread
          return (
            <Link
              key={to}
              to={to}
              aria-label={dot ? `${label}, có tin mới` : label}
              title={label}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative z-10 flex min-w-0 flex-1 items-center justify-center rounded-full transition-colors duration-200 ease-out',
                active ? 'text-accent' : 'text-text-secondary hover:text-text-primary',
              )}
            >
              <span className="relative inline-flex">
                <Icon size={24} strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
                {dot && <span aria-hidden="true" className="absolute -right-1 -top-0.5 size-2.5 rounded-full border-2 border-bg-surface bg-accent" />}
              </span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}

// Màn rộng: thanh tab chuyển thành thanh điều hướng dọc bên trái (D2.1.1 mục 4).
export function NavRail() {
  return (
    <nav aria-label="Điều hướng chính" className="hidden w-[76px] shrink-0 flex-col items-center gap-2 border-r border-border-default bg-bg-surface px-2 py-4 md:flex">
      <LogoMark size={36} className="mb-4" />
      <Items vertical />
      <IconButton label="Tìm nhanh (Ctrl K)" className="mt-auto" onClick={() => useSim.getState().set({ paletteOpen: true })}>
        <Search size={20} />
      </IconButton>
    </nav>
  )
}
