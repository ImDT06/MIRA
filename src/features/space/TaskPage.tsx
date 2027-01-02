import { CalendarArrowDown, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { GroupHeading, MetaLine, taskStatusParts } from '../../components/SourceTag'
import { IconButton } from '../../components/ui/Button'
import { Card, Checkbox } from '../../components/ui/Controls'
import { ConfirmDelete } from '../../components/ui/Dialog'
import { RowMenu } from '../../components/ui/RowMenu'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { Screen } from '../../layout/Screen'
import { addDays, cn, uid } from '../../lib/utils'
import { isOpenTask } from '../../store/selectors'
import { updateData, useData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { Step, Task } from '../../store/types'
import { MiraSays } from '../agent/MiraSays'
import { isPlanned, taskFacts } from '../agent/planner'
import { useTopicJob } from '../jobs/useTopicJob'
import { dayLabel } from '../links/links'
import { Related } from '../links/Related'
import { Gone } from './Gone'
import { moveTask, removeTask, setTaskDone } from './taskActions'
import { TaskSheet } from './TasksPage'

const setSteps = (id: string, recipe: (steps: Step[]) => Step[]) =>
  updateData((data) => {
    const task = data.tasks.find((item) => item.id === id)
    if (task) task.steps = recipe(task.steps ?? [])
  })

function StepList({ task }: { task: Task }) {
  const steps = task.steps ?? []
  const remove = (step: Step) => {
    const at = steps.indexOf(step)
    setSteps(task.id, (list) => list.filter((item) => item.id !== step.id))
    toast('Đã xóa bước', () => setSteps(task.id, (list) => [...list.slice(0, at), step, ...list.slice(at)]))
  }
  return (
    <ul className="divide-y divide-border-default">
      {steps.map((step) => (
        <li key={step.id} className="flex min-h-12 items-center gap-1 pl-2 pr-1">
          <Checkbox hideLabel label={`Bước: ${step.title}`} checked={step.done} onChange={(done) => setSteps(task.id, (list) => list.map((item) => (item.id === step.id ? { ...item, done } : item)))} />
          <span className={cn('t-body min-w-0 flex-1 py-2 transition-colors', step.done && 'text-text-secondary')}>
            <span className={cn('strike', step.done && 'strike-on')}>{step.title}</span>
          </span>
          <IconButton label={`Xóa bước: ${step.title}`} onClick={() => remove(step)}>
            <X size={16} />
          </IconButton>
        </li>
      ))}
    </ul>
  )
}

function AddStep({ taskId }: { taskId: string }) {
  const [title, setTitle] = useState('')
  const add = () => {
    if (!title.trim()) return
    setSteps(taskId, (steps) => [...steps, { id: uid(), title: title.trim(), done: false }])
    setTitle('')
  }
  return (
    <form
      className="flex min-h-12 items-center gap-1 pl-2 pr-1"
      onSubmit={(event) => {
        event.preventDefault()
        add()
      }}
    >
      <span className="inline-flex w-11 shrink-0 justify-center text-text-secondary" aria-hidden="true">
        <Plus size={20} />
      </span>
      <input aria-label="Thêm bước" placeholder="Thêm bước" enterKeyHint="done" value={title} onChange={(event) => setTitle(event.target.value)} onBlur={add} className="h-12 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-text-secondary" />
    </form>
  )
}

// Chi tiết một việc: MIRA nói việc đang tới đâu và nhận làm tiếp phần nào, rồi tới các bước và mục liên quan.
export function TaskPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const task = useData((data) => data.tasks.find((item) => item.id === id))
  const facts = useData((data) => {
    const current = data.tasks.find((item) => item.id === id)
    return current ? taskFacts(data, current).join(' ') : ''
  })
  const planned = useData((data) => data.tasks.some((item) => item.id === id && isPlanned(data, item)))
  const job = useTopicJob(task?.title ?? '', `task:${id}`)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  if (!task) return <Gone title="Việc" back="/space/tasks" />
  const open = isOpenTask(task)
  const steps = task.steps ?? []
  const done = steps.filter((step) => step.done).length
  const late = open && Boolean(task.due) && task.due < addDays(0)

  return (
    <Screen
      title="Việc"
      back="/space/tasks"
      actions={
        <RowMenu
          label="Thao tác khác"
          items={[
            { label: 'Sửa', icon: Pencil, onSelect: () => setEditing(true) },
            ...(open && task.due !== addDays(1) ? [{ label: 'Dời sang mai', icon: CalendarArrowDown, onSelect: () => moveTask(task, addDays(1)) }] : []),
            { label: 'Xóa', icon: Trash2, danger: true, onSelect: () => setDeleting(true) },
          ]}
        />
      }
    >
      <div className="-ml-2.5 flex items-start">
        <span className="-mt-1">
          <Checkbox hideLabel label={`Đánh dấu xong: ${task.title}`} checked={task.status === 'Đã xong'} onChange={(checked) => setTaskDone(task, checked)} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={cn('t-h1 [overflow-wrap:anywhere]', !open && 'text-text-secondary')}>{task.title}</h2>
          <button type="button" aria-label="Sửa hạn và mức ưu tiên" onClick={() => setEditing(true)} className="-ml-1 min-h-9 rounded-tag px-1 text-left hover:bg-bg-muted">
            <MetaLine
              parts={[
                late && { text: 'Quá hạn', tone: 'danger' },
                ...(open ? taskStatusParts(task) : [{ text: task.status, tone: task.status === 'Đã xong' ? ('success' as const) : ('muted' as const) }]),
                { text: task.due ? [dayLabel(task.due), task.time].filter(Boolean).join(', ') : 'Chưa có hạn' },
              ]}
            />
          </button>
        </div>
      </div>

      <MiraSays
        text={[facts, job.note].filter(Boolean).join(' ')}
        asks={open ? [job.ready && job.ask, !planned && { label: 'Lên kế hoạch giúp mình', say: `Lên kế hoạch cho ${task.title}` }, !job.ready && job.ask] : []}
      />

      <section aria-labelledby="steps-heading">
        <GroupHeading id="steps-heading" title="Các bước" />
        {steps.length > 0 && <ProgressBar value={(done / steps.length) * 100} label={`Đã xong ${done} trên ${steps.length} bước`} showValue className="mb-2" />}
        <Card className="overflow-hidden">
          <StepList task={task} />
          <div className={cn(steps.length > 0 && 'border-t border-border-default')}>
            <AddStep taskId={id} />
          </div>
        </Card>
      </section>

      <Related me={`task:${id}`} />

      {editing && (
        <TaskSheet
          draft={task}
          onClose={() => setEditing(false)}
          onDelete={() => {
            setEditing(false)
            setDeleting(true)
          }}
        />
      )}
      {deleting && (
        <ConfirmDelete
          title="Xóa việc này?"
          confirmLabel="Xóa"
          onCancel={() => setDeleting(false)}
          onConfirm={() => {
            removeTask(task)
            navigate('/space/tasks', { replace: true })
          }}
        >
          “{task.title}” sẽ bị xóa khỏi danh sách việc.
        </ConfirmDelete>
      )}
    </Screen>
  )
}
