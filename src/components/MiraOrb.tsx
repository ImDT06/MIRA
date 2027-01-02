import { useState } from 'react'
import { addDays, cn } from '../lib/utils'
import { FEED_ID } from '../features/chat/engine'
import { useData } from '../store/useApp'
import { Sparkle } from './Logo'

const MOOD = { Vui: 'vui', 'Bình thường': undefined, 'Căng thẳng': 'cang-thang', Mệt: 'met' } as const

// Hiện diện của MIRA: quả cầu đổi sắc theo tâm trạng bạn check-in hôm nay và xoay nhẹ khi MIRA đang nghĩ.
// Chỉ là tín hiệu phụ cho mắt; trạng thái luôn có chữ đi kèm.
export function MiraOrb({ size = 32, className }: { size?: number; className?: string }) {
  const mood = useData((data) => (data.checkin?.date === addDays(0) ? data.checkin.mood : null))
  const busy = useData((data) => data.conversations.some((item) => item.id === FEED_ID && item.messages.at(-1)?.status === 'streaming'))
  // Nghĩ xong thì quay nốt vòng đang dở rồi mới dừng, không giật về góc ban đầu.
  const [turning, setTurning] = useState(busy)
  if (busy && !turning) setTurning(true)
  return (
    <span aria-hidden="true" className={cn('relative inline-flex shrink-0 items-center justify-center text-white', className)} style={{ width: size, height: size }}>
      <span className="mira-orb absolute inset-0 rounded-full" data-mood={mood ? MOOD[mood] : undefined} data-busy={turning || undefined} onAnimationIteration={() => !busy && setTurning(false)} />
      <Sparkle size={size * 0.46} className="relative" />
    </span>
  )
}
