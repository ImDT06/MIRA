import { useEffect, useRef, type RefObject } from 'react'

export type AuroraMood = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'denied'

// Dải sáng cực quang dâng lên từ đáy màn, như Gemini Live, pha tím của MIRA.
// Vẽ bằng canvas ở độ phân giải thấp rồi làm mờ bằng CSS: mượt 60 khung hình mà nhẹ máy.
const RIBBONS = [
  { color: [91, 61, 245], speed: 0.55, freq: 1.6, phase: 0, lift: 1 },
  { color: [139, 92, 246], speed: 0.8, freq: 2.3, phase: 1.7, lift: 0.82 },
  { color: [59, 130, 246], speed: 0.65, freq: 1.2, phase: 3.1, lift: 0.7 },
  { color: [217, 70, 239], speed: 0.95, freq: 2.8, phase: 4.4, lift: 0.55 },
]

export function Aurora({ levelRef, mood, dark }: { levelRef: RefObject<number>; mood: AuroraMood; dark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const moodRef = useRef(mood)
  moodRef.current = mood

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let energy = 0
    let time = 0
    let last = performance.now()

    const resize = () => {
            // Canvas nhỏ (tối đa 160 px ngang) được trình duyệt phóng lên nên tự mềm; chỉ cần mờ nhẹ thêm bằng CSS.
      canvas.width = Math.min(160, Math.max(64, Math.round(canvas.clientWidth / 6)))
      canvas.height = Math.max(40, Math.round((canvas.width * canvas.clientHeight) / Math.max(canvas.clientWidth, 1)))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const current = moodRef.current
      const level = levelRef.current ?? 0
      const target =
        current === 'connecting' ? 0.12 : current === 'muted' || current === 'denied' ? 0.04 : current === 'thinking' ? 0.3 : current === 'speaking' ? 0.45 + level * 0.5 : 0.22 + level * 0.75
      energy += (target - energy) * Math.min(dt * 4, 1)
      const pace = (reduced ? 0.15 : 1) * (current === 'thinking' ? 2.2 : current === 'speaking' ? 1.4 : 1)
      time += dt * pace

      const { width: w, height: h } = canvas
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'source-over'
      const alpha = current === 'muted' || current === 'denied' ? 0.12 : dark ? 0.3 : 0.18
      for (const ribbon of RIBBONS) {
        const crest = h * (0.66 - energy * 0.38 * ribbon.lift)
        const [r, g, b] = ribbon.color
        const gradient = ctx.createLinearGradient(0, crest - h * 0.15, 0, h)
        gradient.addColorStop(0, `rgba(${r},${g},${b},0)`)
        gradient.addColorStop(0.3, `rgba(${r},${g},${b},${alpha})`)
        gradient.addColorStop(0.75, `rgba(${r},${g},${b},${alpha * 0.7})`)
        gradient.addColorStop(1, `rgba(${r},${g},${b},${alpha * 0.45})`)
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.moveTo(0, h)
        for (let x = 0; x <= w; x += 2) {
          const u = x / w
          const wave = Math.sin(u * Math.PI * ribbon.freq + time * ribbon.speed + ribbon.phase) * 0.6 + Math.sin(u * Math.PI * ribbon.freq * 2.1 - time * ribbon.speed * 1.3 + ribbon.phase) * 0.4
          // Sóng cao hơn ở giữa màn, thấp dần về hai mép.
          const hump = Math.sin(u * Math.PI) * 0.6 + 0.4
          ctx.lineTo(x, crest - wave * h * (0.05 + energy * 0.12) * hump - hump * h * energy * 0.12)
        }
        ctx.lineTo(w, h)
        ctx.closePath()
        ctx.fill()
      }
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [dark, levelRef])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-[-10%] bottom-[-6%] h-[62%] w-[120%] transition-[filter] duration-700"
      style={{ filter: `blur(22px) saturate(${mood === 'muted' || mood === 'denied' ? 0 : 1.1})` }}
    />
  )
}
