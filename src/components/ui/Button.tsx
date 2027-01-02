import * as Tooltip from '@radix-ui/react-tooltip'
import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '../../lib/utils'

export type ButtonVariant = 'primary' | 'secondary' | 'text' | 'danger'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-pressed active:bg-primary-pressed',
  // Nút phụ như mockup D3: nền trắng, viền xám nhạt, chữ navy.
  secondary: 'border border-border-default bg-bg-surface text-text-primary hover:border-text-secondary hover:bg-bg-muted active:bg-bg-muted',
  text: 'text-accent hover:bg-accent-soft active:bg-accent-soft',
  // Hành động xóa: chữ đỏ trên nền trắng, không tô đỏ cả nút (D2.2).
  danger: 'border border-border-default bg-bg-surface text-danger hover:bg-danger-soft active:bg-danger-soft',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  small?: boolean
  loading?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function Button({ variant = 'primary', small, loading, className, children, disabled, ref, ...props }: ButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        't-button press relative inline-flex items-center justify-center gap-2 rounded-full px-4 py-2',
        small ? 'min-h-11' : 'min-h-12',
        disabled && !loading ? 'pointer-events-none bg-disabled-bg text-disabled-text' : VARIANTS[variant],
        loading && 'pointer-events-none',
        className,
      )}
      {...props}
    >
      <span className={cn('inline-flex items-center justify-center gap-2', loading && 'invisible')}>{children}</span>
      {loading && <LoaderCircle size={20} className="absolute animate-spin" aria-label="Đang xử lý" />}
    </button>
  )
}

const ICON_TONES = {
  default: 'text-text-secondary hover:bg-bg-muted hover:text-text-primary',
  active: 'bg-accent-soft text-accent-strong',
  outline: 'border border-border-default bg-bg-surface text-text-primary hover:bg-accent-soft',
  solid: 'bg-primary text-on-primary hover:bg-primary-pressed',
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  tone?: keyof typeof ICON_TONES
  ref?: Ref<HTMLButtonElement>
}

export function IconButton({ label, tone = 'default', className, children, ref, disabled, ...props }: IconButtonProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          ref={ref}
          type="button"
          aria-label={label}
          disabled={disabled}
          className={cn(
            'press inline-flex size-11 shrink-0 items-center justify-center rounded-full',
            disabled ? 'pointer-events-none bg-disabled-bg text-disabled-text' : ICON_TONES[tone],
            className,
          )}
          {...props}
        >
          {children}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={4} collisionPadding={8} className="t-caption pointer-events-none z-[80] max-w-64 rounded-tag bg-snack-bg px-2 py-1 text-snack-text shadow-float">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
