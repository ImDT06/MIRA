import { updateData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { Task, TaskStatus } from '../../store/types'

const setStatus = (id: string, status: TaskStatus) =>
  updateData((data) => {
    const task = data.tasks.find((item) => item.id === id)
    if (task) task.status = status
  })

export function setTaskDone(task: Task, done: boolean) {
  const previous = task.status
  setStatus(task.id, done ? 'Đã xong' : 'Cần làm')
  toast(done ? `Đã xong “${task.title}”` : `Đã mở lại “${task.title}”`, () => setStatus(task.id, previous))
}

export function removeTask(task: Task) {
  updateData((data) => {
    data.tasks = data.tasks.filter((item) => item.id !== task.id)
  })
  toast('Đã xóa việc', () =>
    updateData((data) => {
      data.tasks.push(task)
    }),
  )
}
