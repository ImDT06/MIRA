import { Check, Flame, Pencil, Repeat, Target, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Card, EmptyState, Tag, type TagTone } from '../../components/ui/Controls'
import { ConfirmDelete, Dialog } from '../../components/ui/Dialog'
import { Field, SelectField } from '../../components/ui/Field'
import { RowMenu } from '../../components/ui/RowMenu'
import { SwipeRow } from '../../components/ui/SwipeRow'
import { SectionHeading } from '../../layout/Screen'
import { addDays, cn, shiftISODate, uid } from '../../lib/utils'
import { updateData, useData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { Goal, Habit, UserData } from '../../store/types'
import { SpaceScreen } from './SpaceScreen'
import { TONE_FILL, toneFor } from '../../lib/tones'

const GOAL_STATUSES: Goal['status'][] = ['Chưa bắt đầu', 'Đang thực hiện', 'Hoàn thành', 'Tạm dừng']
const STATUS_TONE: Record<Goal['status'], TagTone> = { 'Chưa bắt đầu': 'neutral', 'Đang thực hiện': 'info', 'Hoàn thành': 'success', 'Tạm dừng': 'neutral' }

function GoalSheet({ goal, onClose, onDelete }: { goal: Goal | null; onClose: () => void; onDelete: () => void }) {
  const [title, setTitle] = useState(goal?.title ?? '')
  const [progress, setProgress] = useState(goal?.progress ?? 0)
  const [status, setStatus] = useState<Goal['status']>(goal?.status ?? 'Chưa bắt đầu')
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim()) return setError('Bạn đặt tên cho mục tiêu này nhé.')
    updateData((data) => {
      const existing = data.goals.find((item) => item.id === goal?.id)
      if (existing) Object.assign(existing, { title: title.trim(), progress, status })
      else data.goals.push({ id: uid(), title: title.trim(), progress, status })
    })
    toast(goal ? 'Đã cập nhật mục tiêu' : 'Đã thêm 1 mục tiêu')
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={goal ? 'Sửa mục tiêu' : 'Thêm mục tiêu'}
      footer={
        <>
          {goal && (
            <Button variant="danger" onClick={onDelete}>
              Xóa
            </Button>
          )}
          <Button onClick={save}>Lưu</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Tên mục tiêu" autoFocus={!goal} value={title} error={error} onChange={(event) => setTitle(event.target.value)} />
        <SelectField label="Trạng thái" options={GOAL_STATUSES} value={status} onChange={(event) => setStatus(event.target.value as Goal['status'])} />
        <div>
          <label htmlFor="goal-progress" className="t-small block font-medium tabular-nums">
            Tiến độ: {progress}%
          </label>
          <input id="goal-progress" type="range" min={0} max={100} step={5} value={progress} className="h-11 w-full accent-[var(--accent)]" onChange={(event) => setProgress(Number(event.target.value))} />
        </div>
      </div>
    </Dialog>
  )
}

function HabitSheet({ habit, onClose }: { habit: Habit | null; onClose: () => void }) {
  const [title, setTitle] = useState(habit?.title ?? '')
  const [error, setError] = useState('')
  const save = () => {
    if (!title.trim()) return setError('Bạn đặt tên cho thói quen này nhé.')
    updateData((data) => {
      const existing = data.habits.find((item) => item.id === habit?.id)
      if (existing) existing.title = title.trim()
      else data.habits.push({ id: uid(), title: title.trim(), doneDates: [] })
    })
    toast(habit ? 'Đã cập nhật thói quen' : 'Đã thêm 1 thói quen')
    onClose()
  }
  return (
    <Dialog open onClose={onClose} title={habit ? 'Sửa thói quen' : 'Thêm thói quen'} footer={<Button onClick={save}>Lưu</Button>}>
      <Field label="Tên thói quen" autoFocus placeholder="Ví dụ: đọc sách 20 phút" value={title} error={error} onChange={(event) => setTitle(event.target.value)} />
    </Dialog>
  )
}

// Hôm nay chưa tick thì chuỗi vẫn tính đến hôm qua, để người dùng không thấy bị mất chuỗi giữa ngày.
const streak = (dates: string[]) => {
  const today = addDays(0)
  let day = dates.includes(today) ? today : shiftISODate(today, -1)
  let count = 0
  while (dates.includes(day)) {
    count++
    day = shiftISODate(day, -1)
  }
  return count
}

function HabitRow({ habit, onEdit, onDelete }: { habit: Habit; onEdit: () => void; onDelete: () => void }) {
  const today = addDays(0)
  const done = habit.doneDates.includes(today)
  const days = streak(habit.doneDates)
  const toggle = () =>
    updateData((data) => {
      const target = data.habits.find((item) => item.id === habit.id)
      if (target) target.doneDates = done ? target.doneDates.filter((date) => date !== today) : [...target.doneDates, today]
    })

  return (
    <li>
      <SwipeRow onDelete={onDelete}>
        <div className="flex min-h-[72px] items-center gap-2 py-2 pl-4 pr-1">
          <div className="min-w-0 flex-1">
            <h3 className="t-title">{habit.title}</h3>
            <p className="t-small flex items-center gap-1 text-text-secondary">
              {days > 0 && <Flame size={16} className="text-amber" aria-hidden="true" />}
              {days > 0 ? `Chuỗi ${days} ngày` : 'Bắt đầu lại từ hôm nay nhé'}
            </p>
          </div>
          <button
            type="button"
            aria-pressed={done}
            aria-label={`${habit.title}: hôm nay`}
            onClick={toggle}
            className={cn('t-small press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 font-semibold', done ? 'border-transparent bg-success-soft text-success' : 'border-transparent bg-bg-muted hover:bg-accent-soft')}
          >
            {done && <Check size={16} strokeWidth={3} aria-hidden="true" />}
            Hôm nay
          </button>
          <RowMenu
            label={`Thao tác cho: ${habit.title}`}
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

function GoalCard({ goal, onOpen }: { goal: Goal; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="w-full rounded-card border border-border-default bg-bg-surface p-4 text-left shadow-card">
      <span className="flex items-start justify-between gap-2">
        <span className="t-title min-w-0">{goal.title}</span>
        <Tag tone={STATUS_TONE[goal.status]}>{goal.status}</Tag>
      </span>
      <span className="mt-3 flex items-center gap-3">
        <span role="progressbar" aria-valuenow={goal.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Tiến độ ${goal.title}`} className="h-2 flex-1 overflow-hidden rounded-full bg-bg-muted">
          <span className={cn('block h-full rounded-full transition-[width] duration-300 ease-out', goal.progress >= 100 ? 'bg-success' : TONE_FILL[toneFor(goal.id)])} style={{ width: `${goal.progress}%` }} />
        </span>
        <span className="t-small w-10 text-right tabular-nums text-text-secondary">{goal.progress}%</span>
      </span>
    </button>
  )
}

type Deleting = { kind: 'goals'; item: Goal } | { kind: 'habits'; item: Habit }

const remove = ({ kind, item }: Deleting) => {
  updateData((data: UserData) => {
    if (kind === 'goals') data.goals = data.goals.filter(({ id }) => id !== item.id)
    else data.habits = data.habits.filter(({ id }) => id !== item.id)
  })
  toast(kind === 'goals' ? 'Đã xóa mục tiêu' : 'Đã xóa thói quen', () =>
    updateData((data: UserData) => {
      if (kind === 'goals') data.goals.push(item)
      else data.habits.push(item)
    }),
  )
}

// S18 và S19
export function GoalsPage() {
  const goals = useData((data) => data.goals)
  const habits = useData((data) => data.habits)
  const [goalSheet, setGoalSheet] = useState<Goal | 'new' | null>(null)
  const [habitSheet, setHabitSheet] = useState<Habit | 'new' | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [deleting, setDeleting] = useState<Deleting | null>(null)
  const [params] = useSearchParams()
  const summary = useData((data) => data.workflows.find((workflow) => workflow.id === 'weekly')?.runs.find((run) => run.id === params.get('summary'))?.summary)

  return (
    <SpaceScreen tab="goals" addLabel="Thêm mục tiêu hoặc thói quen" onAdd={() => setChoosing(true)}>
      {summary && (
        <section aria-labelledby="weekly-heading" className="rounded-card bg-teal-soft p-4">
          <h2 id="weekly-heading" className="t-overline text-teal-strong">
            Tổng kết cuối tuần
          </h2>
          <p className="t-body mt-1 whitespace-pre-line">{summary}</p>
        </section>
      )}

      {goals.length === 0 && habits.length === 0 ? (
        <EmptyState icon={<Target />} text="Chưa có mục tiêu hay thói quen nào. Bạn bắt đầu bằng một điều nhỏ nhé." action={<Button onClick={() => setChoosing(true)}>Thêm mới</Button>} />
      ) : (
        <>
          <section aria-labelledby="habits-heading">
            <h2 id="habits-heading" className="t-h2 mb-2">
              Thói quen
            </h2>
            {habits.length === 0 ? (
              <p className="t-body text-text-secondary">Chưa có thói quen nào.</p>
            ) : (
              <Card className="overflow-hidden">
                <ul className="divide-y divide-border-default">
                  {habits.map((habit) => (
                    <HabitRow key={habit.id} habit={habit} onEdit={() => setHabitSheet(habit)} onDelete={() => setDeleting({ kind: 'habits', item: habit })} />
                  ))}
                </ul>
              </Card>
            )}
          </section>
          <section aria-labelledby="goals-heading">
            <SectionHeading id="goals-heading" title="Mục tiêu" />
            {goals.length === 0 ? (
              <p className="t-body mt-2 text-text-secondary">Chưa có mục tiêu nào.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-3">
                {goals.map((goal) => (
                  <li key={goal.id}>
                    <GoalCard goal={goal} onOpen={() => setGoalSheet(goal)} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {choosing && (
        <Dialog open onClose={() => setChoosing(false)} title="Thêm mới">
          <div className="flex flex-col gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setChoosing(false)
                setHabitSheet('new')
              }}
            >
              <Repeat size={20} />
              Thói quen
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setChoosing(false)
                setGoalSheet('new')
              }}
            >
              <Target size={20} />
              Mục tiêu
            </Button>
          </div>
        </Dialog>
      )}
      {goalSheet && !deleting && (
        <GoalSheet goal={goalSheet === 'new' ? null : goalSheet} onClose={() => setGoalSheet(null)} onDelete={() => goalSheet !== 'new' && setDeleting({ kind: 'goals', item: goalSheet })} />
      )}
      {habitSheet && <HabitSheet habit={habitSheet === 'new' ? null : habitSheet} onClose={() => setHabitSheet(null)} />}
      {deleting && (
        <ConfirmDelete
          title={deleting.kind === 'goals' ? 'Xóa mục tiêu này?' : 'Xóa thói quen này?'}
          confirmLabel="Xóa"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            remove(deleting)
            setDeleting(null)
            setGoalSheet(null)
          }}
        >
          “{deleting.item.title}” và tiến độ đã ghi sẽ bị xóa.
        </ConfirmDelete>
      )}
    </SpaceScreen>
  )
}
