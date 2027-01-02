import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/utils'
import type { Task } from '../store/types'
import { Tag } from './ui/Controls'

// Nhãn dạng viên, dùng khi cần nổi bật riêng một mục (ghi chú, thẻ của MIRA).
export const ImportantTag = () => <Tag tone="warning">Quan trọng</Tag>

export const MiraTag = () => <Tag tone="accent">MIRA tạo</Tag>

// Trạng thái dạng chữ màu nhỏ trên dòng phụ, như Claude Duet: màu chỉ nằm ở chữ,
// không tô cả khối, nên mắt vẫn đọc tên việc trước (hệ thống phân cấp, figure–ground).
// Cam là cần chú ý, tím là MIRA làm, xanh dương là mới, xanh lá là đã xong. Màu luôn đi kèm chữ, không dùng màu một mình.
export type StatusTone = 'warning' | 'accent' | 'info' | 'success' | 'danger' | 'muted'
const STATUS_TONE: Record<StatusTone, string> = {
  warning: 'font-semibold text-warning',
  accent: 'font-semibold text-accent',
  info: 'font-semibold text-blue-strong',
  success: 'font-semibold text-success',
  danger: 'font-semibold text-danger',
  muted: 'text-text-secondary',
}

export function MetaLine({ parts, className }: { parts: Array<{ text: string; tone?: StatusTone } | false | null | undefined>; className?: string }) {
  const shown = parts.filter(Boolean) as Array<{ text: string; tone?: StatusTone }>
  if (!shown.length) return null
  return (
    <span className={cn('t-small block tabular-nums text-text-secondary', className)}>
      {shown.map((part, index) => (
        <span key={part.text}>
          {index > 0 && <span aria-hidden="true"> · </span>}
          <span className={STATUS_TONE[part.tone ?? 'muted']}>{part.text}</span>
        </span>
      ))}
    </span>
  )
}

export const taskStatusParts = (task: Task): Array<{ text: string; tone: StatusTone }> => {
  const parts: Array<{ text: string; tone: StatusTone }> = []
  if (task.priority === 'Cao') parts.push({ text: 'Quan trọng', tone: 'warning' })
  if (task.source === 'mira') parts.push({ text: 'MIRA tạo', tone: 'accent' })
  return parts
}

// Tiêu đề nhóm kèm số lượng, ví dụ “Hôm nay · 3” (Gestalt: gần nhau và chung vùng thì là một nhóm).
// Nhóm thu gọn được có mũi tên xoay để báo trạng thái mở/đóng (Norman: signifier và feedback).
export function GroupHeading({
  id,
  title,
  count,
  open,
  onToggle,
  action,
}: {
  id?: string
  title: string
  count?: number
  open?: boolean
  onToggle?: () => void
  action?: ReactNode
}) {
  const label = (
    <>
      <span>{title}</span>
      {count !== undefined && <span className="font-medium text-text-secondary"> · {count}</span>}
    </>
  )
  return (
    <div className="mt-3 flex min-h-9 items-center justify-between gap-2">
      <h2 id={id} className="t-title text-text-primary">
        {onToggle ? (
          <button type="button" aria-expanded={open} onClick={onToggle} className="press -ml-1 inline-flex min-h-9 items-center gap-1 rounded-full px-1 hover:bg-bg-muted">
            {label}
            <ChevronDown size={18} aria-hidden="true" className={cn('text-text-secondary transition-transform duration-200', !open && '-rotate-90')} />
          </button>
        ) : (
          label
        )}
      </h2>
      {action}
    </div>
  )
}
