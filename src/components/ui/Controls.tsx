import * as RadixSwitch from '@radix-ui/react-switch'
import * as RadixTabs from '@radix-ui/react-tabs'
import { Check, Search } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/utils'

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card border border-border-default bg-bg-surface shadow-card', className)} {...props} />
}

// Hàng cài đặt: nhãn và giải thích bên trái, điều khiển bên phải; màn hẹp tự xuống dòng.
export function SettingRow({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="t-title">{title}</p>
        {description && <p className="t-small mt-0.5 text-text-secondary">{description}</p>}
      </div>
      <div className="max-w-full shrink-0">{children}</div>
    </div>
  )
}

// Khung T5: minh họa, một câu, một nút.
export function EmptyState({ icon, text, action }: { icon: ReactNode; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-10 text-center">
      <span className="inline-flex size-20 items-center justify-center rounded-full bg-accent-soft text-accent [&>svg]:size-8" aria-hidden="true">
        {icon}
      </span>
      <p className="t-title max-w-[32ch]">{text}</p>
      {action}
    </div>
  )
}

export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative">
      <Search size={20} className="pointer-events-none absolute left-4 top-3.5 text-text-secondary" aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="t-body h-12 w-full rounded-full border border-border-default bg-bg-surface pl-11 pr-4 transition-[border-color,box-shadow] duration-150 ease-out placeholder:text-text-secondary focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-soft)]"
      />
    </div>
  )
}

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean
}

export function Chip({ selected, className, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        't-small press inline-flex min-h-10 items-center gap-2 rounded-full border px-4',
        // Đang chọn: tô tím đặc, chữ trắng, không viền màu.
        selected ? 'border-transparent bg-primary font-semibold text-on-primary' : 'border-transparent bg-bg-muted font-medium hover:bg-accent-soft',
        className,
      )}
      {...props}
    />
  )
}

export type TagTone = 'success' | 'warning' | 'danger' | 'accent' | 'info' | 'neutral'

// Như Claude Duet: trạng thái là một chấm màu và một chữ ngắn, không tô nền cả nhãn.
const TAG_TONES: Record<TagTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  accent: 'text-accent',
  info: 'text-info',
  neutral: 'text-text-secondary',
}

export function Tag({ tone = 'neutral', children }: { tone?: TagTone; children: ReactNode }) {
  return (
    <span className={cn('t-small inline-flex min-h-6 shrink-0 items-center gap-1.5 whitespace-nowrap font-semibold', TAG_TONES[tone])}>
      {/* Nhãn đã có icon riêng thì không thêm chấm. */}
      {(typeof children === 'string' || typeof children === 'number') && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />}
      {children}
    </span>
  )
}

interface ToggleProps {
  label: string
  // Phần tên chỉ dành cho trình đọc màn hình khi nhãn hiển thị chưa đủ rõ.
  srSuffix?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  // Ẩn nhãn khi hàng chứa công tắc đã có tiêu đề hiển thị; trình đọc màn hình vẫn đọc được.
  hideLabel?: boolean
}

export function Toggle({ label, srSuffix, checked, onChange, disabled, hideLabel }: ToggleProps) {
  const id = useId()
  return (
    <span className={cn('inline-flex min-h-11 items-center gap-2', disabled && 'text-disabled-text')}>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        className="relative h-[26px] w-[44px] shrink-0 before:absolute before:-inset-x-1 before:-inset-y-[9px] cursor-pointer rounded-full bg-toggle-off transition-colors duration-150 ease-out disabled:cursor-default disabled:bg-disabled-bg data-[state=checked]:bg-toggle-on"
      >
        <RadixSwitch.Thumb className="block size-[22px] translate-x-0.5 rounded-full bg-[#fff] shadow-sm transition-transform duration-200 ease-out data-[state=checked]:translate-x-[20px]" />
      </RadixSwitch.Root>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 't-small cursor-pointer'}>
        {label}
        {srSuffix && <span className="sr-only">: {srSuffix}</span>}
      </label>
    </span>
  )
}

export function Checkbox({ label, checked, onChange, hideLabel }: ToggleProps) {
  return (
    <label className={cn('group/check relative inline-flex min-h-11 cursor-pointer items-center gap-2', hideLabel && 'min-w-11 justify-center')}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-label={hideLabel ? label : undefined}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex size-[22px] shrink-0 items-center justify-center rounded-[7px] border-[1.6px] transition-colors duration-150 ease-out peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
          checked ? 'border-success bg-success text-bg-surface' : 'border-text-primary bg-bg-surface group-hover/check:bg-accent-soft',
        )}
      >
        {checked && <Check size={16} strokeWidth={3} className="check-pop" />}
      </span>
      {!hideLabel && <span className="t-small">{label}</span>}
    </label>
  )
}

interface SegmentedProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string; icon?: ReactNode }>
}

// Vị trí viên nén lần trước của từng thanh. Khi đổi tab làm màn con gắn lại (như Không gian), viên nén
// bắt đầu từ chỗ cũ rồi trượt sang chỗ mới, thay vì nhảy thẳng.
const lastPill = new Map<string, { left: number; width: number }>()

export function Segmented({ label, value, onChange, options }: SegmentedProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const [pill, setPill] = useState(() => lastPill.get(label) ?? null)

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[data-state="active"]')
      if (!active) return
      const next = { left: active.offsetLeft, width: active.offsetWidth }
      lastPill.set(label, next)
      setPill(next)
    }
    // Chờ một khung hình để trình duyệt vẽ vị trí cũ trước, nhờ vậy chuyển động trượt mới chạy.
    const frame = requestAnimationFrame(measure)
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [label, value])

  return (
    <RadixTabs.Root value={value} onValueChange={onChange}>
      <RadixTabs.List ref={listRef} aria-label={label} className="relative flex w-full gap-1 overflow-x-auto rounded-full bg-segment-bg p-1 [scrollbar-width:none]">
        {pill && (
          <span
            aria-hidden="true"
            className="seg-pill pointer-events-none absolute inset-y-1 left-0 rounded-full bg-bg-surface shadow-card"
            style={{ width: pill.width, transform: `translateX(${pill.left}px)` }}
          />
        )}
        {options.map((option) => (
          <RadixTabs.Trigger
            key={option.value}
            value={option.value}
            className={cn(
              't-small relative z-[1] inline-flex min-h-9 min-w-fit flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 font-medium text-text-secondary transition-colors duration-200 ease-out hover:text-text-primary data-[state=active]:font-semibold data-[state=active]:text-text-primary',
              !pill && 'data-[state=active]:bg-bg-surface data-[state=active]:shadow-card',
            )}
          >
            {option.icon}
            {option.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
    </RadixTabs.Root>
  )
}
