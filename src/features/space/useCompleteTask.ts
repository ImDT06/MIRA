import { useEffect, useRef, useState } from 'react'
import type { Task } from '../../store/types'
import { setTaskDone } from './taskActions'

// Tick xong một việc: ô đánh dấu tô màu và tên việc được gạch ngang trước (phản hồi tức thì),
// dừng một nhịp để người dùng thấy kết quả, rồi hàng mới thu lại và biến mất. Snackbar có Hoàn tác.
// Giảm chuyển động: CSS đã rút thời gian chuyển cảnh, còn nhịp dừng vẫn giữ để người dùng kịp thấy.
export type CompletePhase = 'idle' | 'checked' | 'leaving'

const SHOW_MS = 650
const COLLAPSE_MS = 280

export function useCompleteTask(task: Task) {
  const [phase, setPhase] = useState<CompletePhase>('idle')
  const timers = useRef<number[]>([])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const complete = () => {
    if (phase !== 'idle') return
    setPhase('checked')
    timers.current.push(
      window.setTimeout(() => setPhase('leaving'), SHOW_MS),
      window.setTimeout(() => {
        setTaskDone(task, true)
        setPhase('idle')
      }, SHOW_MS + COLLAPSE_MS),
    )
  }

  return { phase, complete }
}

// Lớp cho phần tử bọc hàng: thu chiều cao về 0 và mờ dần khi rời danh sách.
export const collapseClass = (phase: CompletePhase) =>
  `grid transition-[grid-template-rows,opacity] duration-[280ms] ease-out ${phase === 'leaving' ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`
