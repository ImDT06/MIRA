import { Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { GroupHeading } from '../../components/SourceTag'
import { Card, Checkbox, Tag } from '../../components/ui/Controls'
import { ConfirmDelete } from '../../components/ui/Dialog'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { RowMenu } from '../../components/ui/RowMenu'
import { Screen } from '../../layout/Screen'
import { addDays, cn, dueLabel } from '../../lib/utils'
import { useData } from '../../store/useApp'
import { MiraSays } from '../agent/MiraSays'
import { goalFacts } from '../agent/planner'
import { Related } from '../links/Related'
import { Gone } from './Gone'
import { GoalSheet, removeGoalItem, STATUS_TONE } from './GoalsPage'
import { setTaskDone } from './taskActions'

// Chi tiết một mục tiêu: tiến độ, MIRA gợi việc và giờ để nó nhích lên, các việc đang góp vào.
export function GoalPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const goal = useData((data) => data.goals.find((item) => item.id === id))
  const tasks = useData((data) => data.tasks)
  const links = useData((data) => data.links)
  const own = useMemo(() => {
    const ids = new Set(links.flatMap(([a, b]) => (a === `goal:${id}` ? [b] : b === `goal:${id}` ? [a] : [])))
    return tasks.filter((task) => ids.has(`task:${task.id}`))
  }, [tasks, links, id])
  const facts = useData((data) => {
    const current = data.goals.find((item) => item.id === id)
    return current ? goalFacts(data, current).join(' ') : ''
  })
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  if (!goal) return <Gone title="Mục tiêu" back="/space/goals" />
  const finished = goal.progress >= 100

  return (
    <Screen
      title="Mục tiêu"
      back="/space/goals"
      actions={
        <RowMenu
          label="Thao tác khác"
          items={[
            { label: 'Sửa', icon: Pencil, onSelect: () => setEditing(true) },
            { label: 'Xóa', icon: Trash2, danger: true, onSelect: () => setDeleting(true) },
          ]}
        />
      }
    >
      <div>
        <h2 className="t-h1 [overflow-wrap:anywhere]">{goal.title}</h2>
        <Tag tone={STATUS_TONE[goal.status]}>{goal.status}</Tag>
        <ProgressBar value={goal.progress} paused={goal.status === 'Tạm dừng'} label={`Tiến độ ${goal.title}`} showValue className="mt-2" />
      </div>
      <MiraSays
        text={facts}
        asks={
          finished
            ? []
            : [
                { label: 'Lên kế hoạch giúp mình', say: `Lên kế hoạch cho mục tiêu ${goal.title}` },
                { label: `Lên ${Math.min(100, goal.progress + 5)}%`, say: `${goal.title} ${Math.min(100, goal.progress + 5)}%` },
              ]
        }
      />
      {own.length > 0 && (
        <section aria-labelledby="goal-tasks">
          <GroupHeading id="goal-tasks" title={`Việc góp vào mục tiêu · ${own.filter((task) => task.status === 'Đã xong').length}/${own.length}`} />
          <Card className="mt-1 overflow-hidden">
            <ul className="divide-y divide-border-default">
              {own.map((task) => (
                <li key={task.id} className="flex min-h-14 items-center gap-1 pl-2 pr-4">
                  <Checkbox hideLabel label={`Đánh dấu xong: ${task.title}`} checked={task.status === 'Đã xong'} onChange={(done) => setTaskDone(task, done)} />
                  <Link to={`/space/tasks/${task.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-3 py-2">
                    <span className={cn('t-title min-w-0', task.status === 'Đã xong' && 'text-text-secondary')}>
                      <span className={cn('strike', task.status === 'Đã xong' && 'strike-on')}>{task.title}</span>
                    </span>
                    {task.due && <span className={cn('t-small shrink-0', task.due < addDays(0) && task.status !== 'Đã xong' ? 'text-danger' : 'text-text-secondary')}>{dueLabel(task.due)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
      <Related me={`goal:${id}`} hide="task" />
      {editing && <GoalSheet goal={goal} onClose={() => setEditing(false)} onDelete={() => setDeleting(true)} />}
      {deleting && (
        <ConfirmDelete
          title="Xóa mục tiêu này?"
          confirmLabel="Xóa"
          onCancel={() => setDeleting(false)}
          onConfirm={() => {
            removeGoalItem({ kind: 'goals', item: goal })
            navigate('/space/goals', { replace: true })
          }}
        >
          “{goal.title}” và tiến độ đã ghi sẽ bị xóa.
        </ConfirmDelete>
      )}
    </Screen>
  )
}
