import { useEffect, useState } from 'react'

// Đường cong chung: vào nhanh, dừng êm. Cùng giá trị với --ease-glide trong index.css.
export const GLIDE = 'cubic-bezier(0.32, 0.72, 0, 1)'

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Giữ phần tử lại thêm một nhịp để chạy xong hiệu ứng rời đi rồi mới gỡ khỏi trang.
export function usePresence(open: boolean, ms: number) {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  useEffect(() => {
    if (open || !mounted) return
    const timer = setTimeout(() => setMounted(false), ms)
    return () => clearTimeout(timer)
  }, [open, mounted, ms])
  return { mounted: open || mounted, leaving: !open }
}

export interface Glide {
  follow: () => void
  jump: () => void
  active: () => boolean
  destroy: () => void
}

// Cuộn êm xuống cuối và bám theo khi câu trả lời còn dài ra: mỗi khung hình đi một phần quãng còn lại,
// nên đích đổi giữa chừng cũng không giật. Người dùng chạm hay lăn chuột thì nhường ngay.
export function createGlide(scroller: HTMLElement): Glide {
  let frame = 0
  let last = 0
  let position = 0
  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }
  const jump = () => {
    stop()
    scroller.scrollTop = scroller.scrollHeight
  }
  const step = (now: number) => {
    const end = scroller.scrollHeight - scroller.clientHeight
    position += (end - position) * (1 - Math.exp(-Math.min(Math.max(now - last, 0), 50) / 90))
    last = now
    if (end - position < 0.5) return jump()
    scroller.scrollTop = position
    frame = requestAnimationFrame(step)
  }
  scroller.addEventListener('wheel', stop, { passive: true })
  scroller.addEventListener('touchmove', stop, { passive: true })
  return {
    follow: () => {
      if (frame) return
      if (reducedMotion()) return jump()
      position = scroller.scrollTop
      last = performance.now()
      frame = requestAnimationFrame(step)
    },
    jump,
    active: () => frame !== 0,
    destroy: () => {
      stop()
      scroller.removeEventListener('wheel', stop)
      scroller.removeEventListener('touchmove', stop)
    },
  }
}
