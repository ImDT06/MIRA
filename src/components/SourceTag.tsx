import type { Task } from '../store/types'
import { Tag } from './ui/Controls'

// Việc quan trọng dùng nhãn vàng, không dùng đỏ (D2.2). Mức còn lại không cần nhãn.
export const ImportantTag = () => <Tag tone="warning">Quan trọng</Tag>

export const MiraTag = () => <Tag tone="accent">MIRA tạo</Tag>

export function TaskTags({ task }: { task: Task }) {
  if (task.priority === 'Cao') return <ImportantTag />
  if (task.source === 'mira') return <MiraTag />
  return null
}
