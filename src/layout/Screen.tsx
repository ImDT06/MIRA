import { Bell, ChevronLeft, CircleAlert, Plus, RefreshCw } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router'
import { Button, IconButton } from '../components/ui/Button'
import { EmptyState } from '../components/ui/Controls'
import { cn } from '../lib/utils'
import { useAccount, useData } from '../store/useApp'
import { useSim } from '../store/useSim'
import { MenuButton } from './NavRail'

// Khung T5 cho trạng thái đang tải và lỗi; header của màn giữ nguyên.
function SimulatedState({ state }: { state: 'loading' | 'error' }) {
  const set = useSim((sim) => sim.set)
  if (state === 'error') {
    return (
      <EmptyState
        icon={<CircleAlert />}
        text="Mình chưa tải được nội dung. Bạn kiểm tra kết nối mạng rồi thử lại nhé."
        action={
          <Button onClick={() => set({ page: 'normal' })}>
            <RefreshCw size={20} />
            Thử lại
          </Button>
        }
      />
    )
  }
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Đang tải">
      {['h-36', 'h-[74px]', 'h-[74px]', 'h-[74px]'].map((height, index) => (
        <div key={index} className={cn('animate-pulse rounded-card bg-navy-soft', height)} />
      ))}
    </div>
  )
}

interface ScreenProps {
  title: string
  // Dòng nhỏ phía trên tiêu đề, ví dụ ngày ở Trang chủ.
  eyebrow?: string
  // Phần giữa thanh trên. Có thì tiêu đề nằm trong nội dung (Trang chủ); không có thì tiêu đề nằm ngay trên thanh.
  center?: ReactNode
  description?: string
  // Có back là màn con: header gọn 56 px. Không có là màn gốc, có nút ngăn kéo và tài khoản.
  back?: string
  actions?: ReactNode
  // Phần nằm ngay dưới header, ví dụ ô tìm kiếm.
  top?: ReactNode
  footer?: ReactNode
  // Màn cần nhiều chiều ngang như Lịch.
  wide?: boolean
  children: ReactNode
}

// Vùng nút chính cố định ở đáy của khung T4.
export const ActionBar = ({ children }: { children: ReactNode }) => (
  <div className="border-t border-border-default bg-bg-default">
    <div className="mx-auto flex max-w-[720px] flex-col gap-2 px-4 pb-[max(16px,var(--safe-bottom))] pt-3">{children}</div>
  </div>
)

// Về đúng nơi vừa rời đi; mở thẳng bằng liên kết thì về màn cha.
function BackButton({ to }: { to: string }) {
  const navigate = useNavigate()
  return (
    <Link
      to={to}
      aria-label="Quay lại"
      onClick={(event) => {
        if (!((history.state as { idx?: number } | null)?.idx ?? 0)) return
        event.preventDefault()
        void navigate(-1)
      }}
      className="press -ml-3 inline-flex size-11 items-center justify-center rounded-full hover:bg-bg-muted"
    >
      <ChevronLeft size={24} aria-hidden="true" />
    </Link>
  )
}

// Thông báo và tài khoản gộp một cụm ở góc phải.
function AccountPill() {
  const account = useAccount()
  const unread = useData((data) => data.notifications.filter((item) => !item.read).length)
  return (
    <div className="-mr-1.5 flex items-center">
      <Link to="/notifications" aria-label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'} title="Thông báo" className="relative inline-flex size-11 items-center justify-center rounded-full hover:bg-bg-muted">
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && <span aria-hidden="true" className="absolute right-2.5 top-2.5 size-2.5 rounded-full border-2 border-bg-default bg-coral" />}
      </Link>
      <Link to="/me" aria-label="Tài khoản và cài đặt" title="Tài khoản và cài đặt" className="inline-flex size-11 items-center justify-center rounded-full">
        <span className="t-small inline-flex size-8 items-center justify-center rounded-full bg-accent-soft font-medium text-accent-strong" aria-hidden="true">
          {account?.name.trim().charAt(0).toUpperCase()}
        </span>
      </Link>
    </div>
  )
}

// Chỗ đang đọc dở của từng màn, để bấm quay lại thì về đúng đó thay vì về đầu danh sách.
const places = new Map<string, number>()

export function Screen({ title, center, eyebrow, description, back, actions, top, footer, wide, children }: ScreenProps) {
  const page = useSim((state) => state.page)
  const scrollRef = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const returning = useNavigationType() === 'POP'
  useLayoutEffect(() => {
    if (returning && !center) scrollRef.current?.scrollTo(0, places.get(pathname) ?? 0)
    // Chỉ khôi phục lúc màn vừa mở.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    document.title = `${title} · MIRA`
  }, [title])

  const width = cn('mx-auto w-full px-4', wide ? 'max-w-[1040px]' : 'max-w-[720px]')

  return (
    <div className="relative flex h-full flex-col">
      {back ? (
        <header className="shrink-0 pt-[var(--safe-top)]">
          <div className="mx-auto grid h-14 max-w-[720px] grid-cols-[minmax(44px,1fr)_auto_minmax(44px,1fr)] items-center px-4">
            <BackButton to={back} />
            <h1 className="t-title truncate text-center">{title}</h1>
            <div className="-mr-2 flex justify-end">{actions}</div>
          </div>
        </header>
      ) : (
        // Các nút nổi trên nội dung; lớp chuyển màu phía sau giữ cho chúng dễ đọc khi cuộn.
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 overflow-hidden bg-linear-to-b [scrollbar-gutter:stable] from-bg-default from-60% to-transparent pb-4 pt-[calc(var(--safe-top)+8px)]">
          <div className={cn(width, 'items-center *:pointer-events-auto', center ? 'grid grid-cols-[minmax(44px,1fr)_minmax(0,auto)_minmax(44px,1fr)] gap-2' : 'flex min-h-12')}>
            <div className="flex">
              <MenuButton />
            </div>
            {center ?? (
              <h1 className="t-h1 min-w-0 flex-1 truncate">
                <button type="button" title="Về đầu màn" className="max-w-full truncate" onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}>
                  {title}
                </button>
              </h1>
            )}
            {!center && actions}
            <div className="flex justify-end">
              <AccountPill />
            </div>
          </div>
        </div>
      )}

      <div ref={scrollRef} onScroll={(event) => places.set(pathname, event.currentTarget.scrollTop)} className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
        {!back &&
          (center ? (
            <header className={cn(width, 'pt-[calc(var(--safe-top)+68px)]')}>
              {eyebrow && <p className="t-small text-text-secondary">{eyebrow}</p>}
              <div className="flex min-h-11 items-center justify-between gap-3">
                <h1 className="t-h1">{title}</h1>
                {actions && <div className="-mr-2 flex">{actions}</div>}
              </div>
              {description && <p className="t-small mt-1 text-text-secondary">{description}</p>}
            </header>
          ) : (
            <div className={cn(width, 'pt-[calc(var(--safe-top)+56px)]')}>{description && <p className="t-small mt-1 text-text-secondary">{description}</p>}</div>
          ))}
        {top && <div className={cn(width, 'pt-4')}>{top}</div>}
        {/* Chừa chỗ cho ô nhắn nổi: nội dung vẫn cuộn xuống dưới, nhưng mục cuối không bị che. */}
        <div className={cn(width, 'flex flex-col gap-3', back || center || top ? 'pt-4' : 'pt-2', footer ? 'pb-24' : 'pb-[calc(var(--dock,0px)+12px)]')}>{page === 'normal' ? children : <SimulatedState state={page} />}</div>
      </div>

      {footer && <div className="absolute inset-x-0 bottom-0 z-20">{footer}</div>}
    </div>
  )
}

// Tiêu đề mục trong màn, kèm liên kết bên phải khi cần.
export function SectionHeading({ id, title, action }: { id?: string; title: string; action?: ReactNode }) {
  return (
    <div className="mt-3 flex min-h-8 items-center justify-between gap-2">
      <h2 id={id} className="t-h2">
        {title}
      </h2>
      {action}
    </div>
  )
}

export const linkClass = 't-small inline-flex min-h-11 items-center rounded-tag px-1 font-medium text-accent hover:underline'

// Nút “+” để tự nhập, nằm trong cụm nút góc trên. Cách chính vẫn là nhắn cho MIRA.
export const AddButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <IconButton label={label} onClick={onClick}>
    <Plus size={24} />
  </IconButton>
)
