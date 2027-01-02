import { Check } from 'lucide-react'
import { cn } from '../../lib/utils'

// Thang màu tiến độ dùng chung cả app (xem docs/he-thong-thiet-ke.md):
// 0% chỉ có rãnh xám; 1–39% vàng cam (mới khởi động); 40–79% xanh dương (đang tiến triển);
// 80–99% xanh ngọc (sắp xong); 100% xanh lá kèm dấu tích. Tạm dừng thì xám.
export function progressFill(value: number, paused = false) {
  if (paused) return 'bg-text-secondary/45'
  if (value >= 100) return 'bg-success-line'
  if (value >= 80) return 'bg-teal'
  if (value >= 40) return 'bg-blue'
  return 'bg-amber'
}

export function ProgressBar({ value, label, paused = false, showValue = false, className }: { value: number; label: string; paused?: boolean; showValue?: boolean; className?: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  const done = clamped >= 100 && !paused
  return (
    <span className={cn('flex items-center gap-3', className)}>
      <span role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="block h-2 flex-1 overflow-hidden rounded-full bg-bg-muted">
        <span className={cn('block h-full rounded-full transition-[translate,background-color] duration-500 ease-glide', progressFill(clamped, paused))} style={{ translate: `${clamped - 100}% 0` }} />
      </span>
      {showValue && (
        <span className={cn('t-small inline-flex w-12 shrink-0 items-center justify-end gap-0.5 tabular-nums', done ? 'font-medium text-success' : 'text-text-secondary')}>
          {done && <Check size={14} strokeWidth={3} aria-hidden="true" />}
          {clamped}%
        </span>
      )}
    </span>
  )
}
