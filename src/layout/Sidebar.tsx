import * as RadixDialog from '@radix-ui/react-dialog'
import { Bookmark, MessagesSquare, Plus, Search, Sparkles, StickyNote, Target, Zap, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { MiraOrb } from '../components/MiraOrb'
import { IconButton } from '../components/ui/Button'
import { FEED_ID, isKept, selectConversation } from '../features/chat/engine'
import { cn } from '../lib/utils'
import { useAgent } from '../store/useAgent'
import { useData } from '../store/useApp'
import { useSim } from '../store/useSim'
import { NAV } from './nav'
import { NavIcon } from './NavIcon'

const RECENT = 4

const ROW = 'flex min-h-12 w-full items-center gap-3 rounded-ctl px-3 text-left transition-colors hover:bg-bg-muted'
const Dot = ({ label }: { label: string }) => <span role="img" aria-label={label} className="ml-auto size-2.5 shrink-0 rounded-full bg-coral" />

function Area({ to, label, icon: Icon, tile, note, active }: { to: string; label: string; icon: LucideIcon; tile: string; note?: string; active: boolean }) {
  return (
    <li>
      <Link to={to} aria-current={active ? 'page' : undefined} className={cn(ROW, active && 'bg-bg-muted')}>
        <span className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-[10px]', tile)} aria-hidden="true">
          <Icon size={18} />
        </span>
        <span className="t-title flex-1 truncate">{label}</span>
        {note && <span className="t-small shrink-0 text-text-secondary">{note}</span>}
      </Link>
    </li>
  )
}

// Nội dung ngăn kéo. Trên màn rộng đây là cột trái cố định nên có thêm Việc và Lịch (full).
function SidebarContent({ full }: { full?: boolean }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const conversations = useData((data) => data.conversations)
  const activeId = useData((data) => data.activeConversationId)
  const counts = useData((data) => data.memories.filter((memory) => memory.status === 'pending').length)
  const notes = useData((data) => data.notes.length)
  const feedUnread = conversations.some((item) => item.id === FEED_ID && item.unread)
  const recent = useMemo(
    () =>
      conversations
        .filter((item) => item.id !== FEED_ID && isKept(item) && item.messages.length > 0)
        .reverse()
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, RECENT),
    [conversations],
  )
  const openChat = (id: string | null) => {
    selectConversation(id)
    useAgent.getState().set({ drawerOpen: false })
    navigate('/chat/thread')
  }
  const home = pathname === '/'
  return (
    <>
      <div className="flex items-center gap-3 px-3 pb-4">
        <MiraOrb size={36} />
        <span className="t-h2 flex-1">MIRA</span>
        <IconButton label="Tìm nhanh (Ctrl K)" className="-mr-2" onClick={() => useSim.getState().set({ paletteOpen: true })}>
          <Search size={20} />
        </IconButton>
      </div>
      <nav aria-label={full ? 'Điều hướng chính' : 'Các khu vực khác'} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto border-t border-border-default pt-4">
        <ul className="flex flex-col gap-1">
          <li>
            <Link to="/" aria-current={home ? 'page' : undefined} className={cn('flex min-h-[60px] items-center gap-3 rounded-card border px-3', home ? 'border-border-default bg-bg-muted' : 'border-transparent hover:bg-bg-muted')}>
              <span className="inline-flex size-8 shrink-0 items-center justify-center text-accent" aria-hidden="true">
                <Sparkles size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-title block">Hôm nay</span>
                <span className="t-small block text-text-secondary">Cuộc trò chuyện chính</span>
              </span>
              {feedUnread && <Dot label="Có tin mới" />}
            </Link>
          </li>
          {full &&
            NAV.slice(1).map(({ to, label, icon }) => (
              <li key={to}>
                <Link to={to} aria-current={pathname === to ? 'page' : undefined} className={cn(ROW, pathname === to && 'bg-bg-muted')}>
                  <span className="inline-flex size-8 shrink-0 items-center justify-center" aria-hidden="true">
                    <NavIcon name={icon} active={pathname === to} size={22} />
                  </span>
                  <span className="t-title">{label}</span>
                </Link>
              </li>
            ))}
        </ul>

        <section aria-labelledby={`chats-${full}`}>
          <div className="flex items-center justify-between pl-3">
            <h2 id={`chats-${full}`} className="t-small font-medium text-text-secondary">
              Trò chuyện riêng
            </h2>
            <IconButton label="Trò chuyện mới" onClick={() => openChat(null)}>
              <Plus size={20} />
            </IconButton>
          </div>
          <ul>
            {recent.map((item) => {
              const active = pathname === '/chat/thread' && item.id === activeId
              return (
                <li key={item.id}>
                  <button type="button" aria-current={active ? 'page' : undefined} className={cn(ROW, 'min-h-11', active && 'bg-bg-muted')} onClick={() => openChat(item.id)}>
                    <span className="t-body min-w-0 truncate">{item.title}</span>
                    {item.unread && <Dot label="Có tin mới" />}
                  </button>
                </li>
              )
            })}
            <li>
              <Link to="/chat" className={cn(ROW, 'min-h-11 text-text-secondary')}>
                <MessagesSquare size={18} aria-hidden="true" />
                <span className="t-body">Tất cả trò chuyện</span>
              </Link>
            </li>
          </ul>
        </section>

        <section aria-labelledby={`yours-${full}`}>
          <h2 id={`yours-${full}`} className="t-small mb-1 px-3 font-medium text-text-secondary">
            Của bạn
          </h2>
          <ul className="flex flex-col">
            <Area to="/space/notes" label="Ghi chú" icon={StickyNote} tile="bg-amber-soft text-amber-strong" note={notes ? String(notes) : undefined} active={pathname.startsWith('/space/notes')} />
            <Area to="/space/goals" label="Mục tiêu" icon={Target} tile="bg-teal-soft text-teal-strong" active={pathname.startsWith('/space/goals')} />
            <Area to="/memory" label="Trí nhớ" icon={Bookmark} tile="bg-accent-soft text-accent-strong" note={counts ? `${counts} chờ duyệt` : undefined} active={pathname === '/memory'} />
            <Area to="/me/automation" label="Tự động hóa" icon={Zap} tile="bg-blue-soft text-blue-strong" active={pathname.startsWith('/me/automation')} />
          </ul>
        </section>
      </nav>
    </>
  )
}

export const Sidebar = () => (
  <div className="hidden w-[264px] shrink-0 flex-col border-r border-border-default bg-bg-default px-3 pb-4 pt-4 xl:flex">
    <SidebarContent full />
  </div>
)

// Ngăn kéo cho điện thoại và màn vừa; chạm ra ngoài để đóng.
export function Drawer() {
  const open = useAgent((state) => state.drawerOpen)
  const paletteOpen = useSim((state) => state.paletteOpen)
  const { pathname } = useLocation()
  const close = () => useAgent.getState().set({ drawerOpen: false })
  useEffect(close, [pathname, paletteOpen])
  return (
    <RadixDialog.Root open={open} onOpenChange={(next) => !next && close()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fade fixed inset-0 z-40 bg-overlay" />
        <RadixDialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            ;(event.currentTarget as HTMLElement | null)?.focus()
          }}
          // Bấm lại mục đang mở thì đường dẫn không đổi, nên đóng ngay tại đây.
          onClick={(event) => (event.target as HTMLElement).closest('a') && close()}
          className="drawer fixed inset-y-0 left-0 z-50 flex w-[min(86vw,340px)] rounded-r-dlg shadow-float flex-col bg-bg-default px-3 pb-[max(16px,var(--safe-bottom))] pt-[calc(var(--safe-top)+20px)] outline-none"
        >
          <RadixDialog.Title className="sr-only">Các khu vực của MIRA</RadixDialog.Title>
          <SidebarContent />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
