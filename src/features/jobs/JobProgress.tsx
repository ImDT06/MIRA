import { Check, Circle, CircleAlert, LoaderCircle, RefreshCw, Square } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Tag } from '../../components/ui/Controls'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { cn } from '../../lib/utils'
import { useData } from '../../store/useApp'
import type { Job, JobCard } from '../../store/types'
import type { MessageRef } from '../chat/actions'
import { CardActions, StateCard } from '../chat/Cards'
import { acceptOffer, dismissOffer, restartJob, stopJob } from './actions'
import { getPlan } from './plans'
import { jobState, type JobState } from './status'

function Steps({ job }: { job: Job }) {
  return (
    <ol className="mt-3 flex flex-col gap-2">
      {job.steps.map((label, index) => {
        const done = index < job.step
        const current = index === job.step
        const running = current && job.status === 'running'
        const failed = current && job.status === 'failed'
        const Icon = done ? Check : failed ? CircleAlert : running ? LoaderCircle : Circle
        return (
          <li key={label} aria-current={running ? 'step' : undefined} className={cn('t-small flex items-start gap-2', !done && !current && 'text-text-secondary', running && 'font-medium')}>
            <Icon size={18} className={cn('mt-px shrink-0', done ? 'text-success' : failed ? 'text-danger' : running ? 'animate-spin text-accent' : 'text-text-secondary')} aria-hidden="true" />
            <span className="min-w-0">
              {label}
              <span className="sr-only">{done ? ', đã xong' : failed ? ', bị lỗi' : running ? ', đang làm' : ', chưa làm'}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

const ENDED: Record<Exclude<JobState, 'running' | 'failed' | 'stopped'>, string> = {
  waiting: 'Đã chuẩn bị xong, đang chờ bạn quyết định.',
  done: 'Đã xong và được bạn xác nhận.',
  rejected: 'Bạn đã từ chối kết quả này.',
}

// Tiến độ một việc nền, trông giống nhau trong Trò chuyện và ở màn “MIRA đang làm”.
export function JobProgress({ job, state }: { job: Job; state: JobState }) {
  if (state === 'running') {
    return (
      <StateCard state="active" overline="Đang làm" status={<Tag tone="info">{`${job.step}/${job.steps.length} bước`}</Tag>} title={job.title}>
        <ProgressBar value={(job.step / job.steps.length) * 100} label={`Tiến độ ${job.title}`} className="mb-3" />
        <Steps job={job} />
        <CardActions>
          <Button variant="secondary" small onClick={() => stopJob(job.id)}>
            <Square size={16} />
            Dừng
          </Button>
        </CardActions>
      </StateCard>
    )
  }
  if (state === 'failed' || state === 'stopped') {
    const failed = state === 'failed'
    return (
      <StateCard state="active" overline={failed ? 'Bị lỗi' : 'Đã dừng'} status={failed && <Tag tone="danger">Lỗi</Tag>} title={job.title} description={failed ? 'Mình gặp lỗi giữa chừng, chưa có gì thay đổi.' : 'Mình đã dừng, chưa có gì thay đổi.'}>
        <Steps job={job} />
        <CardActions>
          <Button variant="secondary" small onClick={() => restartJob(job.id)}>
            <RefreshCw size={18} />
            Làm lại
          </Button>
        </CardActions>
      </StateCard>
    )
  }
  return <StateCard state={state === 'done' ? 'done' : 'active'} overline={state === 'waiting' ? 'Đã chuẩn bị xong' : state === 'done' ? 'Đã thực hiện' : 'Đã từ chối'} title={job.title} description={ENDED[state]} />
}

export function JobCardView({ card, target }: { card: JobCard; target: MessageRef }) {
  const job = useData((data) => data.jobs.find((item) => item.id === card.jobId))
  const state = useData((data) => job && jobState(job, data))
  if (job && state) {
    return (
      <>
        <JobProgress job={job} state={state} />
        {state === 'running' && (
          <Link to="/me/jobs" className="t-small mt-1 inline-flex min-h-11 items-center font-semibold text-accent hover:underline">
            Xem mọi việc MIRA đang làm
          </Link>
        )}
      </>
    )
  }
  const { title } = getPlan(card.planId)
  if (card.dismissed) return <StateCard state="muted" overline="Đã từ chối" title={title} description="Mình không làm việc này." />
  return (
    <StateCard state="proposal" overline="Đề nghị làm giúp" title={title} description="Mình làm ở nền rồi gửi bạn xem, không tự lưu hay gửi đi.">
      <CardActions>
        <Button small onClick={() => acceptOffer(target)}>
          Làm giúp mình
        </Button>
        <Button variant="secondary" small onClick={() => dismissOffer(target)}>
          Không cần
        </Button>
      </CardActions>
    </StateCard>
  )
}
