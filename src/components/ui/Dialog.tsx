import * as RadixDialog from '@radix-ui/react-dialog'
import { ChevronLeft, X } from 'lucide-react'
import { useLayoutEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { GLIDE, reducedMotion } from '../../lib/motion'
import { cn } from '../../lib/utils'
import { Button, IconButton } from './Button'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  // Hộp xác nhận gửi hoặc xóa chỉ đóng bằng nút, không đóng bằng Esc, vuốt hay bấm ra ngoài.
  dismissible?: boolean
  // sheet là khung T3; page là khung T4, chiếm cả màn hình trên điện thoại.
  variant?: 'sheet' | 'page'
  children: ReactNode
  footer?: ReactNode
}

// Các màn thường gỡ hẳn Dialog ngay khi đóng, nên hiệu ứng rời đi không kịp chạy. Để lại một bản sao chỉ để nhìn,
// trượt ra đúng như khi đóng bình thường rồi tự xóa.
function leaveGhost(content: HTMLElement) {
  const layer = content.parentElement
  const overlay = layer?.previousElementSibling
  if (!layer || !overlay) return
  const ghost = document.createElement('div')
  ghost.inert = true
  ghost.ariaHidden = 'true'
  ghost.append(overlay.cloneNode(true), layer.cloneNode(true))
  ghost.style.pointerEvents = 'none'
  for (const element of ghost.querySelectorAll<HTMLElement>('[id], [data-state="open"], [name]')) {
    element.removeAttribute('id')
    element.removeAttribute('name')
    if (element.dataset.state === 'open') element.dataset.state = 'closed'
  }
  for (const element of ghost.querySelectorAll<HTMLElement>('.pointer-events-auto, .fade')) element.style.pointerEvents = 'none'
  const scrolled = content.querySelector('.overflow-y-auto')?.scrollTop ?? 0
  // Chờ React gỡ xong. Nếu hộp vẫn còn trên trang (React chạy thử effect hai lần khi phát triển) thì bỏ qua.
  queueMicrotask(() => {
    if (content.isConnected) return
    document.body.append(ghost)
    ghost.querySelector('.overflow-y-auto')?.scrollTo(0, scrolled)
    setTimeout(() => ghost.remove(), 240)
  })
}

export function Dialog({ open, onClose, title, dismissible = true, variant = 'sheet', children, footer }: DialogProps) {
  const contentRef = useRef<HTMLDivElement>(null)
  const dragStart = useRef<number | null>(null)
  const isPage = variant === 'page'

  useLayoutEffect(
    () => () => {
      if (contentRef.current?.dataset.state === 'open') leaveGhost(contentRef.current)
    },
    [],
  )

  // Vuốt phần đầu sheet xuống để đóng.
  const drag = (event: PointerEvent) => {
    const element = contentRef.current
    if (!element || dragStart.current === null) return
    const offset = Math.max(0, event.clientY - dragStart.current)
    element.style.transform = `translateY(${offset}px)`
  }
  const release = (event: PointerEvent) => {
    const element = contentRef.current
    if (!element || dragStart.current === null) return
    const offset = event.clientY - dragStart.current
    dragStart.current = null
    const settle = () => {
      if (!reducedMotion()) element.animate([{ transform: element.style.transform || 'none' }, { transform: 'none' }], { duration: 280, easing: GLIDE })
      element.style.transform = ''
    }
    if (offset <= 80) return settle()
    // Giữ nguyên chỗ đang kéo để hiệu ứng đóng trượt tiếp từ đó. Nếu màn không cho đóng thì trả sheet về.
    onClose()
    setTimeout(() => element.isConnected && element.dataset.state === 'open' && settle(), 60)
  }

  return (
    <RadixDialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fade fixed inset-0 z-40 bg-overlay" />
        {/* Lớp ngoài lo vị trí để hiệu ứng trượt ở lớp trong không đè lên phép căn giữa. */}
        <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
          <RadixDialog.Content
            ref={contentRef}
            aria-describedby={undefined}
            // Focus vào cả sheet thay vì nút Đóng, để chú thích của nút không tự bật lên. Ô nhập có autoFocus vẫn được ưu tiên.
            onOpenAutoFocus={(event) => {
              event.preventDefault()
              contentRef.current?.focus({ preventScroll: true })
            }}
            onEscapeKeyDown={(event) => !dismissible && event.preventDefault()}
            onInteractOutside={(event) => !dismissible && event.preventDefault()}
            className={cn(
              'bottom-sheet pointer-events-auto flex outline-none w-full flex-col bg-bg-surface shadow-float md:max-h-[90dvh] md:max-w-[520px] md:rounded-dlg',
              isPage ? 'h-full pt-[var(--safe-top)] md:h-auto' : 'max-h-[90dvh] rounded-t-dlg',
            )}
          >
            {isPage ? (
              <div className="flex h-14 shrink-0 items-center px-1">
                <IconButton label="Quay lại" onClick={onClose}>
                  <ChevronLeft size={24} />
                </IconButton>
              </div>
            ) : (
              <div
                className={cn('shrink-0', dismissible && 'touch-none')}
                onPointerDown={(event) => {
                  if (dismissible && event.pointerType === 'touch' && !(event.target as HTMLElement).closest('button')) {
                    dragStart.current = event.clientY
                    event.currentTarget.setPointerCapture(event.pointerId)
                  }
                }}
                onPointerMove={drag}
                onPointerUp={release}
                onPointerCancel={release}
              >
                <div className="flex justify-center pt-2 md:hidden" aria-hidden="true">
                  <span className="h-1 w-10 rounded-full bg-grid-line" />
                </div>
                <div className="flex min-h-14 items-center justify-between gap-2 pl-4 pr-2">
                  <RadixDialog.Title className="t-title">{title}</RadixDialog.Title>
                  {dismissible && (
                    <IconButton label="Đóng" onClick={onClose}>
                      <X size={20} />
                    </IconButton>
                  )}
                </div>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-1">
              {isPage && <RadixDialog.Title className="t-h1 mb-1">{title}</RadixDialog.Title>}
              {children}
            </div>
            {footer && <div className="flex shrink-0 gap-3 border-t border-border-default px-4 pb-[calc(16px+var(--safe-bottom))] pt-3 *:min-w-0 *:flex-1">{footer}</div>}
          </RadixDialog.Content>
        </div>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}

interface ConfirmDeleteProps {
  title: string
  children: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

// Mọi thao tác xóa đều đi qua hộp này (D2.2, P1 FR-04).
export function ConfirmDelete({ title, children, confirmLabel, onConfirm, onCancel }: ConfirmDeleteProps) {
  return (
    <Dialog
      open
      onClose={onCancel}
      dismissible={false}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Hủy
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="t-body">{children}</div>
    </Dialog>
  )
}
