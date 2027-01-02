import { ListChecks, Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { GroupHeading, MetaLine, taskStatusParts } from '../../components/SourceTag'
import { Button } from '../../components/ui/Button'
import { Card, Checkbox, EmptyState } from '../../components/ui/Controls'
import { ConfirmDelete, Dialog } from '../../components/ui/Dialog'
import { DateField, Field, SelectField } from '../../components/ui/Field'
import { RowMenu } from '../../components/ui/RowMenu'
import { SwipeRow } from '../../components/ui/SwipeRow'
import { addDays, cn, dueLabel, uid } from '../../lib/utils'
import { isOpenTask, PRIORITY_RANK } from '../../store/selectors'
import { updateData, useData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { Priority, Task, TaskStatus } from '../../store/types'
import { WorkList } from '../jobs/WorkList'
import { SpaceScreen } from './SpaceScreen'
import { removeTask, setTaskDone } from './taskActions'
import { collapseClass, useCompleteTask } from './useCompleteTask'

const STATUSES: TaskStatus[] = ['Cần làm', 'Đang làm', 'Đã xong', 'Đã hủy']
const PRIORITIES: Record<string, Priority> = { 'Quan trọng': 'Cao', 'Bình thường': 'Vừa', 'Chưa gấp': 'Thấp' }
const NO_TIME = 'Không đặt giờ'
const TIMES = [NO_TIME, ...Array.from({ length: 48 }, (_, index) => `${String(Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`)]

// Việc chia theo thời điểm, như danh sách tác vụ của Claude Duet: mỗi nhóm có tiêu đề và số lượng,
// nhóm “Đã xong” thu gọn mặc định để màn tập trung vào việc còn phải làm.
type Group = 'overdue' | 'today' | 'upcoming' | 'nodue' | 'done'
const GROUPS: Array<{ key: Group; title: string }> = [
  { key: 'overdue', title: 'Quá hạn' },
  { key: 'today', title: 'Hôm nay' },
  { key: 'upcoming', title: 'Sắp tới' },
  { key: 'nodue', title: 'Chưa có hạn' },
  { key: 'done', title: 'Đã xong' },
]

const groupOf = (task: Task): Group => {
  if (!isOpenTask(task)) return 'done'
  if (!task.due) return 'nodue'
  const today = addDays(0)
  return task.due < today ? 'overdue' : task.due === today ? 'today' : 'upcoming'
}

type Draft = Omit<Task, 'id'> & { id?: string }

export function TaskSheet({ draft, onClose, onDelete }: { draft: Draft; onClose: () => void; onDelete: () => void }) {
  const [form, setForm] = useState(draft)
  const [error, setError] = useState('')

  const save = () => {
    const title = form.title.trim()
    if (!title) return setError('Bạn đặt tên cho việc này nhé.')
    updateData((data) => {
      const next = { ...form, title, time: form.due ? form.time : undefined }
      const existing = data.tasks.find((task) => task.id === form.id)
      if (existing) Object.assign(existing, next)
      else data.tasks.push({ ...next, id: uid() })
    })
    toast(draft.id ? 'Đã cập nhật việc' : 'Đã thêm 1 việc')
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={draft.id ? 'Sửa việc' : 'Thêm việc'}
      footer={
        <>
          {draft.id && (
            <Button variant="danger" onClick={onDelete}>
              Xóa
            </Button>
          )}
          <Button onClick={save}>Lưu</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Tên việc" autoFocus={!draft.id} value={form.title} error={error} onChange={(event) => setForm({ ...form, title: event.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <DateField label="Hạn" clearable value={form.due} onChange={(event) => setForm({ ...form, due: event.target.value })} />
          {form.due && (
            <SelectField
              label="Giờ"
              options={form.time && !TIMES.includes(form.time) ? [form.time, ...TIMES] : TIMES}
              value={form.time ?? NO_TIME}
              onChange={(event) => setForm({ ...form, time: event.target.value === NO_TIME ? undefined : event.target.value })}
            />
          )}
        </div>
        <SelectField
          label="Mức ưu tiên"
          options={Object.keys(PRIORITIES)}
          value={Object.keys(PRIORITIES).find((label) => PRIORITIES[label] === form.priority) ?? 'Bình thường'}
          onChange={(event) => setForm({ ...form, priority: PRIORITIES[event.target.value] })}
        />
        {draft.id && <SelectField label="Trạng thái" options={STATUSES} value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as TaskStatus })} />}
      </div>
    </Dialog>
  )
}

// Trong nhóm “Hôm nay” chỉ ghi giờ, vì tiêu đề nhóm đã nói ngày (tránh lặp thông tin).
const dueText = (task: Task, inToday = false) => [task.due && !inToday ? dueLabel(task.due) : '', task.due && task.time, task.status === 'Đang làm' || task.status === 'Đã hủy' ? task.status : ''].filter(Boolean).join(' · ')

function TaskRow({ task, inToday, onEdit, onDelete }: { task: Task; inToday?: boolean; onEdit: () => void; onDelete: () => void }) {
  const finished = !isOpenTask(task)
  const { phase, complete } = useCompleteTask(task)
  const struck = finished || phase !== 'idle'
  return (
    <li className={collapseClass(phase)}>
      <div className="min-h-0 overflow-hidden">
      <SwipeRow onDelete={onDelete}>
        <div className="flex min-h-16 items-center gap-1 py-1 pl-2 pr-1">
          <Checkbox
            hideLabel
            label={`Đánh dấu xong: ${task.title}`}
            checked={task.status === 'Đã xong' || phase !== 'idle'}
            onChange={(checked) => (checked && !finished ? complete() : setTaskDone(task, checked))}
          />
          <div className="flex min-w-0 flex-1 items-center">
            <Link to={`/space/tasks/${task.id}`} className="min-w-0 flex-1 basis-32 rounded-tag py-1 text-left">
              <span className={cn('t-title block transition-colors duration-300', struck && 'text-text-secondary')}>
                <span className={cn('strike', struck && 'strike-on', finished && 'strike-now')}>{task.title}</span>
              </span>
              <MetaLine parts={[...(finished ? [] : taskStatusParts(task)), { text: dueText(task, inToday) }, Boolean(!finished && task.steps?.length) && { text: `${task.steps?.filter((step) => step.done).length}/${task.steps?.length} bước` }]} />
            </Link>
          </div>
          <RowMenu
            label={`Thao tác cho: ${task.title}`}
            items={[
              { label: 'Sửa', icon: Pencil, onSelect: onEdit },
              { label: 'Xóa', icon: Trash2, danger: true, onSelect: onDelete },
            ]}
          />
        </div>
      </SwipeRow>
      </div>
    </li>
  )
}

// S12
export function TasksPage() {
  const tasks = useData((data) => data.tasks)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [deleting, setDeleting] = useState<Task | null>(null)
  const [showDone, setShowDone] = useState(false)

  const groups = useMemo(() => {
    const byGroup: Record<Group, Task[]> = { overdue: [], today: [], upcoming: [], nodue: [], done: [] }
    for (const task of tasks) byGroup[groupOf(task)].push(task)
    const open = (a: Task, b: Task) => (a.due || '9').localeCompare(b.due || '9') || (a.time || '99').localeCompare(b.time || '99') || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    for (const key of ['overdue', 'today', 'upcoming', 'nodue'] as const) byGroup[key].sort(open)
    byGroup.done.sort((a, b) => b.due.localeCompare(a.due))
    return byGroup
  }, [tasks])

  const create = () => setDraft({ title: '', due: addDays(0), priority: 'Vừa', status: 'Cần làm', source: 'user' })

  return (
    <SpaceScreen tab="tasks" addLabel="Thêm việc" onAdd={create}>
      <WorkList suggest />
      {tasks.length === 0 ? (
        <EmptyState icon={<ListChecks />} text="Chưa có việc nào. Bạn tự thêm hoặc nhờ MIRA trong Trò chuyện nhé." action={<Button onClick={create}>Thêm việc</Button>} />
      ) : (
        GROUPS.filter(({ key }) => groups[key].length > 0).map(({ key, title }) => {
          const done = key === 'done'
          return (
            <section key={key} aria-labelledby={`group-${key}`} className="flex flex-col gap-2">
              <GroupHeading id={`group-${key}`} title={title} count={groups[key].length} open={done ? showDone : undefined} onToggle={done ? () => setShowDone(!showDone) : undefined} />
              {(!done || showDone) && (
                <Card className="overflow-hidden">
                  <ul className="divide-y divide-border-default">
                    {groups[key].map((task) => (
                      <TaskRow key={task.id} task={task} inToday={key === 'today'} onEdit={() => setDraft(task)} onDelete={() => setDeleting(task)} />
                    ))}
                  </ul>
                </Card>
              )}
            </section>
          )
        })
      )}

      {draft && !deleting && <TaskSheet draft={draft} onClose={() => setDraft(null)} onDelete={() => setDeleting(draft as Task)} />}
      {deleting && (
        <ConfirmDelete
          title="Xóa việc này?"
          confirmLabel="Xóa"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            removeTask(tasks.find((task) => task.id === deleting.id) ?? deleting)
            setDeleting(null)
            setDraft(null)
          }}
        >
          “{deleting.title}” sẽ bị xóa khỏi danh sách việc.
        </ConfirmDelete>
      )}
    </SpaceScreen>
  )
}
