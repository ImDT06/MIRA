import * as Tooltip from '@radix-ui/react-tooltip'
import { Menu } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { MiraOrb } from '../components/MiraOrb'
import { IconButton } from '../components/ui/Button'
import { FEED_ID } from '../features/chat/engine'
import { cn } from '../lib/utils'
import { useAgent } from '../store/useAgent'
import { useData } from '../store/useApp'
import { hasNavBar, NAV } from './nav'
import { NavIcon } from './NavIcon'

const openDrawer = () => useAgent.getState().set({ drawerOpen: true })

// Chấm ở nút mở ngăn kéo: có tin mới trong một cuộc trò chuyện riêng.
export const useOtherUnread = () => useData((data) => data.conversations.some((item) => item.unread && item.id !== FEED_ID))
const useFeedUnread = () => useData((data) => data.conversations.some((item) => item.unread && item.id === FEED_ID))

// Thanh đáy trên điện thoại: viên thuốc ba icon không chữ (tên mục ở aria-label). Viên nén trượt tới mục đang mở
// và icon ở đó được tô đặc.
// Ẩn khi bàn phím mở để nhường chỗ cho cuộc trò chuyện.
export function NavBar() {
  const { pathname } = useLocation()
  const typing = useAgent((state) => state.keyboard !== 'none')
  const unread = useFeedUnread()
  if (!hasNavBar(pathname) || typing) return null
  const index = NAV.findIndex(({ to }) => to === pathname)
  return (
    <nav aria-label="Điều hướng chính" className="relative mt-2 flex h-14 rounded-full border border-border-default bg-bg-surface p-1 shadow-card md:hidden">
      <span aria-hidden="true" className="nav-pill absolute inset-y-1 left-1 rounded-full bg-bg-muted" style={{ width: `calc((100% - 8px) / ${NAV.length})`, transform: `translateX(${index * 100}%)` }} />
      {NAV.map(({ to, label, icon }, item) => {
        const active = item === index
        const dot = to === '/' && unread
        return (
          <Link
            key={to}
            to={to}
            aria-label={dot ? `${label}, có tin mới` : label}
            aria-current={active ? 'page' : undefined}
            className={cn('nav-item relative flex min-w-0 flex-1 items-center justify-center rounded-full transition-colors duration-200', active ? 'text-text-primary' : 'text-text-secondary')}
          >
            <span className="relative">
              <NavIcon name={icon} active={active} />
              {dot && <span aria-hidden="true" className="absolute -right-1.5 -top-0.5 size-2.5 rounded-full border-2 border-bg-surface bg-coral" />}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}

// Từ 768 tới 1279 px: thanh dọc chỉ có icon. Rộng hơn nữa thì dùng cột Sidebar.
export function NavRail() {
  const { pathname } = useLocation()
  const unread = useFeedUnread()
  const other = useOtherUnread()
  return (
    <nav aria-label="Điều hướng chính" className="hidden w-[76px] shrink-0 flex-col items-center gap-2 border-r border-border-default px-2 py-4 md:flex xl:hidden">
      <MiraOrb size={36} className="mb-2" />
      <IconButton label={other ? 'Mở ngăn kéo, có tin mới' : 'Mở ngăn kéo'} className="relative" onClick={openDrawer}>
        <Menu size={22} />
        {other && <span aria-hidden="true" className="absolute right-2 top-2 size-2.5 rounded-full border-2 border-bg-default bg-coral" />}
      </IconButton>
      {NAV.map(({ to, label, icon }) => {
        const active = to === pathname
        const dot = to === '/' && unread
        return (
          <Tooltip.Root key={to}>
            <Tooltip.Trigger asChild>
              <Link to={to} aria-label={dot ? `${label}, có tin mới` : label} aria-current={active ? 'page' : undefined} className="nav-item group flex h-14 w-full items-center justify-center rounded-ctl">
                <span className={cn('relative inline-flex h-10 w-14 items-center justify-center rounded-full transition-colors duration-150', active ? 'bg-bg-muted text-text-primary' : 'text-text-secondary group-hover:bg-bg-muted group-hover:text-text-primary')}>
                  <NavIcon name={icon} active={active} />
                  {dot && <span aria-hidden="true" className="absolute right-3 top-1.5 size-2.5 rounded-full border-2 border-bg-default bg-coral" />}
                </span>
              </Link>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content side="right" sideOffset={6} collisionPadding={8} className="t-caption pointer-events-none z-[80] rounded-tag bg-snack-bg px-2 py-1 text-snack-text shadow-float">
                {label}
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        )
      })}
    </nav>
  )
}

export function MenuButton() {
  const other = useOtherUnread()
  return (
    <IconButton label={other ? 'Mở ngăn kéo, có tin mới' : 'Mở ngăn kéo'} className="relative -ml-3 text-text-primary md:hidden" onClick={openDrawer}>
      <Menu size={20} />
      {other && <span aria-hidden="true" className="absolute right-2 top-2 size-2.5 rounded-full border-2 border-bg-default bg-coral" />}
    </IconButton>
  )
}
