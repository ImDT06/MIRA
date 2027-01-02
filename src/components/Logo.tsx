import { cn } from '../lib/utils'

// Avatar MIRA: ngôi sao bốn cánh vàng chanh trên nền gần đen, giữ nguyên ở cả Sáng và Tối.
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-[#222226] text-mark', className)} style={{ width: size, height: size }} aria-hidden="true">
      <Sparkle size={size * 0.5} />
    </span>
  )
}

export function Sparkle({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 2c1.300 6 4 8.700 10 10-6 1.300-8.700 4-10 10-1.300-6-4-8.700-10-10 6-1.300 8.700-4 10-10Z" />
    </svg>
  )
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2" role="img" aria-label="MIRA">
      <LogoMark size={size} />
      <span className="t-h2">MIRA</span>
    </span>
  )
}
