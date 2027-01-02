import { CalendarDays, Check, ChevronRight, CircleAlert, Clock, Moon, Play, RefreshCw, Sun, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Card, Checkbox, Chip, Tag, Toggle } from '../../components/ui/Controls'
import { Dialog } from '../../components/ui/Dialog'
import { FieldError, TimeField } from '../../components/ui/Field'
import { ActionBar, Screen, SectionHeading } from '../../layout/Screen'
import { cn, dateTimeLabel, sleep, WEEKDAYS, WEEKDAYS_SHORT } from '../../lib/utils'
import { getData, updateData, useData } from '../../store/useApp'
import { useToast, toast } from '../../store/useToast'
import type { Workflow, WorkflowContent, WorkflowId, WorkflowRun } from '../../store/types'
import { CardActions, RescheduleRows, StateCard } from '../chat/Cards'
import { confirmProposal, rejectProposal, runWorkflow, scheduleLabel, WEEK_ORDER } from './run'
import { TONE_SOFT, toneFor } from '../../lib/tones'

const ICONS: Record<WorkflowId, LucideIcon> = { morning: Sun, evening: Moon, weekly: CalendarDays }
const CONTENTS: WorkflowContent[] = ['Lịch', 'Việc', 'Nhắc nhở']

export const setWorkflowEnabled = (id: WorkflowId, enabled: boolean) =>
  updateData((data) => {
    const workflow = data.workflows.find((item) => item.id === id)
    if (workflow) workflow.enabled = enabled
  })

const toggleWorkflow = ({ id, title }: Workflow, enabled: boolean) => {
  setWorkflowEnabled(id, enabled)
  toast(`Đã ${enabled ? 'bật' : 'tắt'} ${title}`)
}

function RunButton({ workflow, retry, disabled }: { workflow: Workflow; retry?: boolean; disabled?: boolean }) {
  const [running, setRunning] = useState(false)
  const run = async () => {
    setRunning(true)
    await sleep(900)
    const ok = runWorkflow(workflow.id)
    setRunning(false)
    if (ok) toast(`${workflow.title} đã xong, xem ở ${getData().settings.notifications ? 'Thông báo' : 'Lịch sử chạy'}`)
    else useToast.getState().show({ text: `${workflow.title} chưa chạy được`, kind: 'error' })
  }
  return (
    <Button variant="secondary" small loading={running} disabled={disabled} onClick={run}>
      {retry ? <RefreshCw size={18} /> : <Play size={18} />}
      {retry ? 'Chạy lại' : 'Chạy ngay'}
      <span className="sr-only">: {workflow.title}</span>
    </Button>
  )
}

const waiting = (run?: WorkflowRun) => run?.proposal?.state === 'pending'

const PendingTag = () => (
  <Tag tone="warning">
    <Clock size={14} aria-hidden="true" />
    Đang chờ xác nhận
  </Tag>
)

const ReadOnlyNote = () => <p className="t-caption text-text-secondary">MIRA chỉ đọc và tóm tắt, không tự thay đổi gì</p>

// S21
export function AutomationPage() {
  const workflows = useData((data) => data.workflows)
  return (
    <Screen title="Tự động hóa" back="/me">
      <ul className="flex flex-col gap-3">
        {workflows.map((workflow) => {
          const Icon = ICONS[workflow.id]
          const lastRun = workflow.runs[0]
          return (
            <li key={workflow.id}>
              <Card className="p-4">
                <div className="flex items-start gap-3">
                  <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-ctl', workflow.enabled ? TONE_SOFT[toneFor(workflow.id)] : 'bg-bg-muted text-text-secondary')} aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <Link to={`/me/automation/${workflow.id}`} className="group -my-0.5 min-w-0 flex-1 rounded-tag py-0.5">
                    <span className="t-title flex items-center gap-1 group-hover:text-accent">
                      {workflow.title}
                      <ChevronRight size={18} className="shrink-0 text-text-secondary" aria-hidden="true" />
                    </span>
                    <span className="t-small block text-text-secondary">{scheduleLabel(workflow)}</span>
                  </Link>
                  <Toggle hideLabel label={workflow.enabled ? 'Đang bật' : 'Đang tắt'} srSuffix={workflow.title} checked={workflow.enabled} onChange={(enabled) => toggleWorkflow(workflow, enabled)} />
                </div>
                <p className="t-small mt-3">{workflow.description}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 basis-40">
                    {waiting(lastRun) ? (
                      <Link to={`/me/automation/${workflow.id}?run=${lastRun.id}`} className="inline-flex min-h-11 items-center">
                        <PendingTag />
                      </Link>
                    ) : lastRun?.status === 'Lỗi' ? (
                      <p className="t-small flex items-center gap-1 text-danger">
                        <CircleAlert size={16} aria-hidden="true" />
                        Lỗi · {dateTimeLabel(lastRun.at)}
                      </p>
                    ) : (
                      lastRun && <p className="t-small text-text-secondary">Lần gần nhất: {dateTimeLabel(lastRun.at)}</p>
                    )}
                  </div>
                  <RunButton workflow={workflow} retry={lastRun?.status === 'Lỗi'} />
                </div>
                <div className="mt-3 border-t border-border-default pt-3">
                  <ReadOnlyNote />
                </div>
              </Card>
            </li>
          )
        })}
      </ul>
    </Screen>
  )
}

function ConfigRow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      <p className="t-small mb-1.5 font-medium" aria-hidden="true">
        {title}
      </p>
      {children}
    </div>
  )
}

// Đề xuất dời việc của một lần chạy, dùng chung với màn “MIRA đang làm”.
export function RunProposal({ workflowId, run }: { workflowId: WorkflowId; run: WorkflowRun }) {
  const { proposal } = run
  if (!proposal) return null
  if (proposal.state === 'rejected') return <StateCard state="muted" overline="Đã từ chối" title="Giữ nguyên kế hoạch" description="Mình không dời việc nào." />
  const done = proposal.state === 'done'
  return (
    <StateCard
      state={done ? 'done' : 'pending'}
      overline={done ? 'Đã thực hiện' : 'Xem trước'}
      title={done ? `Đã dời ${proposal.items.length} việc` : `Dời ${proposal.items.length} việc chưa xong`}
      description={done ? undefined : 'Việc trong MIRA · không cần quyền ngoài'}
    >
      <RescheduleRows items={proposal.items} />
      {!done && (
        <CardActions>
          <Button small onClick={() => confirmProposal(workflowId, run.id, proposal.items)}>
            Xác nhận
          </Button>
          <Button variant="secondary" small onClick={() => rejectProposal(workflowId, run.id)}>
            Từ chối
          </Button>
        </CardActions>
      )}
    </StateCard>
  )
}

function RunResult({ workflow, run, onClose }: { workflow: Workflow; run: WorkflowRun; onClose: () => void }) {
  return (
    <Dialog open onClose={onClose} title={workflow.title}>
      <p className="t-small text-text-secondary">
        {dateTimeLabel(run.at)} · {run.trigger}
      </p>
      <p className="t-body mt-2 whitespace-pre-line">{run.summary}</p>
      {run.proposal && (
        <div className="mt-4">
          <RunProposal workflowId={workflow.id} run={run} />
        </div>
      )}
    </Dialog>
  )
}

function RunTag({ run }: { run: WorkflowRun }) {
  if (waiting(run)) return <PendingTag />
  const failed = run.status === 'Lỗi'
  const Icon = failed ? CircleAlert : Check
  return (
    <Tag tone={failed ? 'danger' : 'success'}>
      <Icon size={14} aria-hidden="true" />
      {failed ? 'Lỗi' : 'Đã chạy'}
    </Tag>
  )
}

function RunHistory({ workflow }: { workflow: Workflow }) {
  const [params, setParams] = useSearchParams()
  const viewed = workflow.runs.find((run) => run.id === params.get('run'))
  const view = (id?: string) => setParams(id ? { run: id } : {}, { replace: true })

  return (
    <section aria-labelledby="history-heading">
      <SectionHeading id="history-heading" title="Lịch sử chạy" />
      {workflow.runs.length === 0 ? (
        <p className="t-small mt-1 text-text-secondary">Chưa có lần chạy nào. Bạn bấm “Chạy ngay” để xem thử nhé.</p>
      ) : (
        <Card className="mt-2 px-4">
          <ul className="divide-y divide-border-default">
            {workflow.runs.map((run) => (
              <li key={run.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <div className="min-w-0 flex-1 basis-36">
                  <p className="t-title tabular-nums">{dateTimeLabel(run.at)}</p>
                  <p className="t-small mb-1 text-text-secondary">{run.trigger}</p>
                  <RunTag run={run} />
                </div>
                {run.status === 'Lỗi' ? (
                  <RunButton workflow={workflow} retry />
                ) : (
                  <Button variant="text" small className="-mr-4" onClick={() => view(run.id)}>
                    Xem
                    <span className="sr-only"> kết quả {dateTimeLabel(run.at)}</span>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {viewed && <RunResult workflow={workflow} run={viewed} onClose={() => view()} />}
    </section>
  )
}

const sameSet = (a: Array<string | number>, b: Array<string | number>) => [...a].sort().join() === [...b].sort().join()

// S22
function ConfigScreen({ workflow }: { workflow: Workflow }) {
  const [time, setTime] = useState(workflow.time)
  const [days, setDays] = useState(workflow.days)
  const [contents, setContents] = useState(workflow.contents)

  const dirty = time !== workflow.time || !sameSet(days, workflow.days) || !sameSet(contents, workflow.contents)
  const error = days.length === 0 ? 'Bạn chọn ít nhất một ngày chạy nhé.' : contents.length === 0 ? 'Bạn chọn ít nhất một nội dung nhé.' : ''
  const canSave = !error && (dirty || !workflow.enabled)

  const save = () => {
    updateData((data) => {
      const target = data.workflows.find((item) => item.id === workflow.id)
      if (target) Object.assign(target, { time, days, contents, enabled: true })
    })
    toast(workflow.enabled ? 'Đã lưu cấu hình' : `Đã bật ${workflow.title}`)
  }

  return (
    <Screen
      title={workflow.title}
      back="/me/automation"
      footer={
        <ActionBar>
          {error ? <FieldError>{error}</FieldError> : !canSave && <p className="t-caption text-center text-text-secondary">Bạn chưa đổi gì nên chưa cần lưu.</p>}
          <Button onClick={save} disabled={!canSave}>
            {workflow.enabled ? 'Lưu' : 'Lưu và bật'}
          </Button>
        </ActionBar>
      }
    >
      <div>
        <p className="t-body">{workflow.description}</p>
        <ReadOnlyNote />
      </div>
      <Toggle label={workflow.enabled ? 'Đang bật' : 'Đang tắt'} srSuffix={workflow.title} checked={workflow.enabled} onChange={(enabled) => toggleWorkflow(workflow, enabled)} />
      <TimeField label="Giờ chạy" value={time} onChange={(event) => setTime(event.target.value)} />
      <ConfigRow title="Ngày chạy">
        <div className="grid grid-cols-7 gap-1">
          {WEEK_ORDER.map((day) => (
            <Chip key={day} aria-label={WEEKDAYS[day]} selected={days.includes(day)} className="justify-center !px-0" onClick={() => setDays(days.includes(day) ? days.filter((item) => item !== day) : [...days, day])}>
              {WEEKDAYS_SHORT[day]}
            </Chip>
          ))}
        </div>
      </ConfigRow>
      <ConfigRow title="Nội dung gồm">
        <div className="flex flex-wrap gap-x-6">
          {CONTENTS.map((content) => (
            <Checkbox key={content} label={content} checked={contents.includes(content)} onChange={(checked) => setContents(checked ? [...contents, content] : contents.filter((item) => item !== content))} />
          ))}
        </div>
      </ConfigRow>
      <div className="flex flex-wrap items-center gap-3">
        <RunButton workflow={workflow} disabled={dirty} />
        {dirty && <p className="t-caption min-w-0 flex-1 text-text-secondary">Lưu thay đổi trước khi chạy thử nhé.</p>}
      </div>
      <RunHistory workflow={workflow} />
    </Screen>
  )
}

export function WorkflowConfigPage() {
  const { id } = useParams()
  const workflow = useData((data) => data.workflows.find((item) => item.id === id))
  if (!workflow) return <Navigate to="/me/automation" replace />
  return <ConfigScreen key={workflow.id} workflow={workflow} />
}
