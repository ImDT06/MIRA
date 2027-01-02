import { Trash2 } from 'lucide-react'
import { useRef, type PointerEvent, type ReactNode } from 'react'

const TRIGGER = 72
const LIMIT = 96

// Vuốt trái để xóa trên màn cảm ứng. Luôn có cách khác trong menu “…” và luôn qua hộp xác nhận.
export function SwipeRow({ onDelete, children }: { onDelete: () => void; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const offset = useRef(0)

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!start.current || !row.current) return
    const dx = event.clientX - start.current.x
    if (offset.current === 0 && (dx > -8 || Math.abs(event.clientY - start.current.y) > -dx)) return
    if (offset.current === 0) event.currentTarget.setPointerCapture(event.pointerId)
    offset.current = Math.max(-LIMIT, Math.min(dx, -1))
    // Đang vuốt thì hàng đi sát ngón tay; chỉ lúc thả mới trượt về.
    row.current.style.transition = 'none'
    row.current.style.translate = `${offset.current}px 0`
  }
  const end = (cancelled: boolean) => {
    if (!start.current) return
    start.current = null
    if (row.current) {
      row.current.style.transition = ''
      row.current.style.translate = ''
    }
    const passed = offset.current <= -TRIGGER
    offset.current = 0
    if (passed && !cancelled) onDelete()
  }

  return (
    <div className="relative overflow-hidden">
      <span aria-hidden="true" className="t-caption absolute inset-y-0 right-0 flex w-24 flex-col items-center justify-center gap-0.5 bg-danger-soft font-medium text-danger">
        <Trash2 size={18} />
        Xóa
      </span>
      <div
        ref={row}
        className="relative touch-pan-y bg-bg-surface transition-[translate] duration-300 ease-glide"
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') start.current = { x: event.clientX, y: event.clientY }
        }}
        onPointerMove={move}
        onPointerUp={() => end(false)}
        onPointerCancel={() => end(true)}
      >
        {children}
      </div>
    </div>
  )
}
