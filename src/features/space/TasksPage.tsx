import { ListChecks, Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { TaskTags } from '../../components/SourceTag'
import { Button } from '../../components/ui/Button'
import { Card, Checkbox, Chip, EmptyState } from '../../components/ui/Controls'
import { ConfirmDelete, Dialog } from '../../components/ui/Dialog'
import { DateField, Field, SelectField } from '../../components/ui/Field'
import { RowMenu } from '../../components/ui/RowMenu'
import { SwipeRow } from '../../components/ui/SwipeRow'
import { addDays, cn, dueLabel, uid } from '../../lib/utils'
import { isOpenTask, PRIORITY_RANK } from '../../store/selectors'
import { updateData, useData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { Priority, Task, TaskStatus } from '../../store/types'
import { SpaceScreen } from './SpaceScreen'
import { removeTask, setTaskDone } from './taskActions'

const STATUSES: TaskStatus[] = ['Cần làm', 'Đang làm', 'Đã xong', 'Đã hủy']
const PRIORITIES: Record<string, Priority> = { 'Quan trọng': 'Cao', 'Bình thường': 'Vừa', 'Chưa gấp': 'Thấp' }
const NO_TIME = 'Không đặt giờ'
const TIMES = [NO_TIME, ...Array.from({ length: 48 }, (_, index) => `${String(Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`)]

const FILTERS = ['Tất cả', 'Hôm nay', 'Sắp tới', 'Đã xong'] as const
type Filter = (typeof FILTERS)[number]

// Việc quá hạn vẫn cần làm nên nằm trong “Hôm nay”.
const matches = (task: Task, filter: Filter) => {
  if (filter === 'Tất cả') return true
  if (filter === 'Đã xong') return !isOpenTask(task)
  const now = Boolean(task.due) && task.due <= addDays(0)
  return isOpenTask(task) && (filter === 'Hôm nay' ? now : !now)
}

type Draft = Omit<Task, 'id'> & { id?: string }

function TaskSheet({ draft, onClose, onDelete }: { draft: Draft; onClose: () => void; onDelete: () => void }) {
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

const dueText = (task: Task) => {
  const parts = [dueLabel(task.due), task.due && task.time, task.status === 'Đang làm' || task.status === 'Đã hủy' ? task.status : '']
  // Quá hạn chỉ ghi bằng chữ, không tô đỏ (D2.2).
  if (task.due && task.due < addDays(0) && isOpenTask(task)) parts.unshift('Quá hạn')
  return parts.filter(Boolean).join(' · ')
}

function TaskRow({ task, onEdit, onDelete }: { task: Task; onEdit: () => void; onDelete: () => void }) {
  const finished = !isOpenTask(task)
  return (
    <li>
      <SwipeRow onDelete={onDelete}>
        <div className="flex min-h-16 items-center gap-1 px-2 py-1">
          <Checkbox hideLabel label={`Đánh dấu xong: ${task.title}`} checked={task.status === 'Đã xong'} onChange={(checked) => setTaskDone(task, checked)} />
          {/* Chữ phóng lớn thì nhãn tự xuống dòng thay vì đè lên tên việc. */}
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
            <button type="button" onClick={onEdit} className="min-w-0 flex-1 basis-32 rounded-tag py-1 text-left">
              <span className={cn('t-title block', finished && 'text-text-secondary line-through')}>{task.title}</span>
              <span className="t-small block tabular-nums text-text-secondary">{dueText(task)}</span>
            </button>
            {!finished && <TaskTags task={task} />}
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
    </li>
  )
}

// S12
export function TasksPage() {
  const tasks = useData((data) => data.tasks)
  const [filter, setFilter] = useState<Filter>('Tất cả')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [deleting, setDeleting] = useState<Task | null>(null)

  const visible = useMemo(
    () =>
      tasks
        .filter((task) => matches(task, filter))
        .sort((a, b) => {
          const finished = Number(!isOpenTask(a)) - Number(!isOpenTask(b))
          if (finished) return finished
          // Việc đã xong: mới nhất trước. Việc đang mở: gần hạn trước, không hạn ở cuối.
          if (!isOpenTask(a)) return b.due.localeCompare(a.due)
          return (a.due || '9').localeCompare(b.due || '9') || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
        }),
    [tasks, filter],
  )

  const create = () => setDraft({ title: '', due: addDays(filter === 'Sắp tới' ? 1 : 0), priority: 'Vừa', status: 'Cần làm', source: 'user' })
  const empty: Record<Filter, string> = {
    'Tất cả': 'Chưa có việc nào. Bạn tự thêm hoặc nhờ MIRA trong Trò chuyện nhé.',
    'Hôm nay': 'Hôm nay không còn việc nào cần làm.',
    'Sắp tới': 'Chưa có việc nào sắp tới.',
    'Đã xong': 'Chưa có việc nào đã xong.',
  }

  return (
    <SpaceScreen tab="tasks" addLabel="Thêm việc" onAdd={create}>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" role="group" aria-label="Lọc việc">
        {FILTERS.map((option) => (
          <Chip key={option} selected={filter === option} className="shrink-0 whitespace-nowrap" onClick={() => setFilter(option)}>
            {option}
          </Chip>
        ))}
      </div>
      {visible.length === 0 ? (
        <EmptyState icon={<ListChecks />} text={empty[filter]} action={<Button onClick={create}>Thêm việc</Button>} />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border-default">
            {visible.map((task) => (
              <TaskRow key={task.id} task={task} onEdit={() => setDraft(task)} onDelete={() => setDeleting(task)} />
            ))}
          </ul>
        </Card>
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
