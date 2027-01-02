import type { LucideIcon } from 'lucide-react'
import { cn } from '../lib/utils'

// Ô biểu tượng có màu theo loại nội dung, để lướt qua một danh sách lẫn nhiều loại vẫn phân biệt được.
// Cùng bảng màu với ngăn kéo: ghi chú hổ phách, mục tiêu xanh ngọc, trí nhớ tím, tự động hóa xanh dương.
export type TileTone = 'blue' | 'amber' | 'teal' | 'coral' | 'accent' | 'danger' | 'neutral'
const TILE: Record<TileTone, string> = {
  blue: 'bg-blue-soft text-blue-strong',
  amber: 'bg-amber-soft text-amber-strong',
  teal: 'bg-teal-soft text-teal-strong',
  coral: 'bg-coral-soft text-coral-strong',
  accent: 'bg-accent-soft text-accent-strong',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-bg-muted text-text-primary',
}
export const TILE_TEXT: Record<TileTone, string> = {
  blue: 'text-blue-strong',
  amber: 'text-amber-strong',
  teal: 'text-teal-strong',
  coral: 'text-coral-strong',
  accent: 'text-accent-strong',
  danger: 'text-danger',
  neutral: 'text-text-secondary',
}

export const IconTile = ({ icon: Icon, tone, className }: { icon: LucideIcon; tone: TileTone; className?: string }) => (
  <span aria-hidden="true" className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-[11px]', TILE[tone], className)}>
    <Icon size={19} />
  </span>
)
