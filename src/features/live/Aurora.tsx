import { useEffect, useRef, type RefObject } from 'react'

export type AuroraMood = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'denied'

// Cực quang dâng từ đáy màn, như Gemini Live, pha tím của MIRA.
// Hai lớp: dải sóng nền mờ, và nhiều đám mây màu trôi lệch nhịp nhau ở phía trên.
// Vẽ trên canvas độ phân giải thấp rồi làm mờ bằng CSS nên mượt mà nhẹ máy.
type Rgb = [number, number, number]

const RIBBONS: { color: Rgb; speed: number; freq: number; phase: number; lift: number }[] = [
  { color: [91, 61, 245], speed: 0.55, freq: 1.6, phase: 0, lift: 1 },
  { color: [59, 130, 246], speed: 0.65, freq: 1.2, phase: 3.1, lift: 0.7 },
]

// Mỗi đám mây có màu, cỡ, hướng trôi và nhịp riêng. depth nhỏ là lớp xa: to hơn, trôi chậm hơn (thị sai).
const CLOUDS: { color: Rgb; size: number; depth: number; dir: number; speed: number; seed: number; base: number }[] = [
  { color: [91, 61, 245], size: 0.62, depth: 0.35, dir: 1, speed: 0.05, seed: 0.3, base: 0.82 },
  { color: [139, 92, 246], size: 0.5, depth: 0.55, dir: -1, speed: 0.07, seed: 1.9, base: 0.72 },
  { color: [59, 130, 246], size: 0.44, depth: 0.7, dir: 1, speed: 0.09, seed: 3.7, base: 0.78 },
  { color: [217, 70, 239], size: 0.34, depth: 0.85, dir: -1, speed: 0.11, seed: 5.2, base: 0.66 },
  { color: [45, 190, 200], size: 0.28, depth: 1, dir: 1, speed: 0.13, seed: 7.9, base: 0.74 },
]

// Nhiễu mượt rẻ: tổng các sóng sin có tần số lệch nhau, không lặp lại rõ ràng.
const drift = (t: number, seed: number) =>
  Math.sin(t * 0.9 + seed) * 0.5 + Math.sin(t * 1.7 + seed * 2.3) * 0.3 + Math.sin(t * 2.9 + seed * 4.1) * 0.2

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
    let swirl = 0
    let time = 0
    let last = performance.now()

    const resize = () => {
      // Canvas nhỏ (tối đa 160 px ngang) được trình duyệt phóng lên nên tự mềm.
      const width = Math.min(160, Math.max(64, Math.round(canvas.clientWidth / 6)))
      const height = Math.max(40, Math.round((width * canvas.clientHeight) / Math.max(canvas.clientWidth, 1)))
      // Đặt lại cỡ là canvas bị xóa trắng, nên chỉ làm khi cỡ đổi thật và vẽ lại ngay trong khung hình đó.
      if (canvas.width === width && canvas.height === height) return
      canvas.width = width
      canvas.height = height
      paint()
    }
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const current = moodRef.current
      const level = levelRef.current ?? 0
      const calm = current === 'muted' || current === 'denied'
      const target =
        current === 'connecting' ? 0.12 : calm ? 0.04 : current === 'thinking' ? 0.32 : current === 'speaking' ? 0.42 + level * 0.5 : 0.2 + level * 0.8
      energy += (target - energy) * Math.min(dt * 4, 1)
      // Lúc nghĩ các đám mây xoáy quanh giữa màn; các lúc khác nhả dần về chỗ cũ.
      swirl += ((current === 'thinking' ? 1 : 0) - swirl) * Math.min(dt * 1.5, 1)
      const pace = (reduced ? 0.15 : 1) * (current === 'thinking' ? 2.4 : current === 'speaking' ? 1.5 : calm ? 0.45 : 1)
      time += dt * pace

      paint()
    }

    const paint = () => {
      const current = moodRef.current
      const level = levelRef.current ?? 0
      const calm = current === 'muted' || current === 'denied'
      const { width: w, height: h } = canvas
      ctx.clearRect(0, 0, w, h)

      // Lớp nền: dải sóng mờ bám đáy.
      ctx.globalCompositeOperation = 'source-over'
      const bandAlpha = calm ? 0.1 : dark ? 0.24 : 0.14
      for (const ribbon of RIBBONS) {
        const crest = h * (0.74 - energy * 0.3 * ribbon.lift)
        const [r, g, b] = ribbon.color
        const gradient = ctx.createLinearGradient(0, crest - h * 0.12, 0, h)
        gradient.addColorStop(0, `rgba(${r},${g},${b},0)`)
        gradient.addColorStop(0.35, `rgba(${r},${g},${b},${bandAlpha})`)
        gradient.addColorStop(1, `rgba(${r},${g},${b},${bandAlpha * 0.6})`)
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.moveTo(0, h)
        for (let x = 0; x <= w; x += 2) {
          const u = x / w
          const wave = Math.sin(u * Math.PI * ribbon.freq + time * ribbon.speed + ribbon.phase)
          const hump = Math.sin(u * Math.PI) * 0.6 + 0.4
          ctx.lineTo(x, crest - wave * h * (0.04 + energy * 0.08) * hump - hump * h * energy * 0.1)
        }
        ctx.lineTo(w, h)
        ctx.closePath()
        ctx.fill()
      }

      // Lớp mây: mỗi đám trôi theo hướng riêng, lượn lên xuống, đổi dáng, hoà màu vào nhau.
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over'
      const cloudAlpha = calm ? 0.1 : dark ? 0.3 : 0.26
      const pulse = current === 'speaking' ? 1 + Math.sin(time * 7) * 0.08 * (0.4 + level) : 1
      for (const cloud of CLOUDS) {
        const t = time * (0.35 + cloud.depth * 0.65)
        // Trôi ngang vòng quanh màn, chậm với lớp xa.
        let x = (((cloud.seed * 0.13 + cloud.dir * t * cloud.speed) % 1) + 1) % 1
        x = -0.15 + x * 1.3 + drift(t * 0.6, cloud.seed) * 0.08
        let y = cloud.base - energy * (0.25 + cloud.depth * 0.25) + drift(t * 0.8, cloud.seed + 11) * 0.06
        if (swirl > 0.01) {
          const angle = t * 1.6 * cloud.dir + cloud.seed
          const radius = 0.18 + cloud.depth * 0.12
          x += (0.5 + Math.cos(angle) * radius - x) * swirl * 0.7
          y += (0.6 + Math.sin(angle) * radius * 0.5 - y) * swirl * 0.7
        }
        // Đổi dáng: bầu dục co giãn theo nhiễu; khi nghe thì phồng theo giọng.
        const grow = (1 + energy * 0.55 + (current === 'listening' ? level * 0.35 : 0)) * pulse
        const rx = cloud.size * w * 0.5 * grow * (1 + drift(t * 1.1, cloud.seed + 3) * 0.22)
        const ry = cloud.size * h * 0.5 * grow * (1 + drift(t * 1.3, cloud.seed + 7) * 0.22)
        const [r, g, b] = cloud.color
        ctx.save()
        ctx.translate(x * w, y * h)
        ctx.rotate(drift(t * 0.4, cloud.seed + 5) * 0.5)
        ctx.scale(1, ry / rx)
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
        gradient.addColorStop(0, `rgba(${r},${g},${b},${cloudAlpha})`)
        gradient.addColorStop(0.55, `rgba(${r},${g},${b},${cloudAlpha * 0.5})`)
        gradient.addColorStop(1, `rgba(${r},${g},${b},0)`)
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(0, 0, rx, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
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
      className="pointer-events-none absolute inset-x-[-10%] bottom-[-6%] h-[70%] w-[120%] transition-[filter] duration-700"
      style={{ filter: `blur(20px) saturate(${mood === 'muted' || mood === 'denied' ? 0 : 1.15})` }}
    />
  )
}
