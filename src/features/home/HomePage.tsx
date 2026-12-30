import { ArrowUp, Bell, CalendarDays, ChevronRight, ListTodo, LoaderCircle, Moon, Sun } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Sparkle } from '../../components/Logo'
import { ImportantTag, MiraTag } from '../../components/SourceTag'
import { Button, IconButton } from '../../components/ui/Button'
import { Card, Checkbox, Chip, EmptyState } from '../../components/ui/Controls'
import { Dialog } from '../../components/ui/Dialog'
import { linkClass, Screen, SectionHeading } from '../../layout/Screen'
import { useMinutes } from '../../lib/hooks'
import { addDays, fromMinutes, longDate, toMinutes } from '../../lib/utils'
import { isOpenTask, isSlow, occursOn, useEvents } from '../../store/selectors'
import { getData, updateData, useAccount, useData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { CalendarEvent, Mood, Task, Workflow } from '../../store/types'
import { summarize } from '../automation/run'
import { startCareChat, startChat } from '../chat/engine'
import { HoldMic } from '../chat/HoldMic'
import { useWorkSummary } from '../jobs/summary'
import { setTaskDone } from '../space/taskActions'

const MAX_ITEMS = 4

const MOODS: Array<{ value: Mood; reply?: string }> = [
  { value: 'Vui', reply: 'Nghe vui quá, chúc bạn một ngày trôi chảy nhé' },
  { value: 'Bình thường', reply: 'Cảm ơn bạn đã cho mình biết nhé' },
  { value: 'Căng thẳng', reply: 'Mình hiểu, cần gỡ bớt việc thì nhắn mình nhé' },
  // Banner “Đang chậm lại” hiện ngay và có nút Tắt nên không cần thêm thông báo.
  { value: 'Mệt' },
]

function CheckinCard() {
  const save = (mood: Mood | null, reply?: string) => {
    const { checkin, slowDate } = getData()
    const today = addDays(0)
    updateData((data) => {
      data.checkin = { date: today, mood }
      if (mood === 'Mệt') data.slowDate = today
    })
    if (reply) {
      toast(reply, () =>
        updateData((data) => {
          data.checkin = checkin
          data.slowDate = slowDate
        }),
      )
    }
  }
  return (
    <Card className="p-4 pt-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="t-title">Hôm nay bạn thấy thế nào?</h2>
        <button type="button" className={linkClass} onClick={() => save(null)}>
          Bỏ qua
        </button>
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {MOODS.map(({ value, reply }) => (
          <Chip key={value} className="shrink-0 flex-1 justify-center whitespace-nowrap !px-2.5" onClick={() => save(value, reply)}>
            {value}
          </Chip>
        ))}
      </div>
    </Card>
  )
}

function SlowBanner() {
  const navigate = useNavigate()
  const turnOff = () => {
    const { slowDate } = getData()
    updateData((data) => {
      data.slowDate = null
    })
    toast('Đã tắt chế độ chậm lại', () =>
      updateData((data) => {
        data.slowDate = slowDate
      }),
    )
  }
  return (
    <section aria-labelledby="slow-heading" className="rounded-card bg-accent-soft p-4">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-bg-surface text-accent" aria-hidden="true">
          <Moon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="slow-heading" className="t-title">
            Đang chậm lại
          </h2>
          <p className="t-small">Hôm nay mình chỉ giữ việc quan trọng.</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <Button
          small
          onClick={() => {
            startCareChat()
            navigate('/chat/thread')
          }}
        >
          Nói với MIRA
        </Button>
        <Button variant="text" small onClick={turnOff}>
          Tắt
          <span className="sr-only"> chế độ chậm lại</span>
        </Button>
      </div>
    </section>
  )
}

// Một dòng dẫn sang màn “MIRA đang làm”, chỉ hiện khi có việc đang chạy hoặc đang chờ.
function WorkStrip() {
  const { running, waiting } = useWorkSummary()
  if (!running && !waiting) return null
  const Icon = running ? LoaderCircle : ListTodo
  return (
    <Link to="/me/jobs" state={{ from: 'home' }} className="press flex min-h-14 items-center gap-3 rounded-card border border-border-default bg-bg-surface px-4 py-2 shadow-card hover:bg-accent-soft">
      <Icon size={20} className={running ? 'shrink-0 animate-spin text-accent' : 'shrink-0 text-accent'} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="t-title block">{running ? `MIRA đang làm ${running} việc` : 'MIRA chờ bạn quyết định'}</span>
        {waiting > 0 && <span className="t-small block text-text-secondary">{waiting} mục chờ bạn xem</span>}
      </span>
      <ChevronRight size={20} className="shrink-0 text-text-secondary" aria-hidden="true" />
    </Link>
  )
}

type Item = { kind: 'task'; task: Task; time: string } | { kind: 'event'; event: CalendarEvent; time: string }

const isImportant = (item: Item) => item.kind === 'task' && item.task.priority === 'Cao'

function useToday(minutes: number) {
  const tasks = useData((data) => data.tasks)
  const events = useEvents()
  const slow = useData(isSlow)
  const today = addDays(0)
  return useMemo(() => {
    const todayTasks = tasks.filter((task) => task.due === today)
    const open = todayTasks.filter(isOpenTask)
    const upcoming = events.filter((event) => occursOn(event, today) && toMinutes(event.end) > minutes).sort((a, b) => a.start.localeCompare(b.start))
    // Lịch hẹn vẫn hiện khi chậm lại, vì ẩn đi có thể làm người dùng lỡ hẹn; chỉ việc chưa gấp mới được ẩn.
    const shown = slow ? open.filter((task) => task.priority === 'Cao') : open
    const items: Item[] = [
      ...shown.map((task): Item => ({ kind: 'task', task, time: task.time ?? '' })),
      ...upcoming.map((event): Item => ({ kind: 'event', event, time: event.start })),
    ].sort((a, b) => Number(isImportant(b)) - Number(isImportant(a)) || (a.time || '99').localeCompare(b.time || '99'))
    return { slow, open, upcoming, items, hidden: open.length - shown.length, done: todayTasks.filter((task) => task.status === 'Đã xong').length }
  }, [tasks, events, slow, today, minutes])
}

function briefText(evening: boolean, { open, upcoming, slow, done }: ReturnType<typeof useToday>) {
  const important = open.filter((task) => task.priority === 'Cao')
  if (evening) {
    return {
      title: done ? `Hôm nay bạn đã xong ${done} việc` : 'Hôm nay vậy là đủ rồi',
      body: open.length ? `Còn ${open.length} việc chưa xong. Mình có thể đề xuất dời sang mai.` : 'Không còn việc nào dang dở. Bạn nghỉ ngơi nhé.',
    }
  }
  const [first] = important.length ? important : open
  const next = upcoming[0] && `Lịch gần nhất: ${upcoming[0].title} lúc ${upcoming[0].start}.`
  return {
    title: important.length ? `Hôm nay có ${important.length} việc quan trọng` : open.length ? `Hôm nay có ${open.length} việc` : 'Hôm nay khá thoáng',
    body: [first ? (slow ? `Chỉ cần xong “${first.title}” là đủ.` : `Mình gợi ý bắt đầu với “${first.title}”.`) : 'Bạn có thể dành thời gian cho điều mình thích.', next].filter(Boolean).join(' '),
  }
}

// Khối navy duy nhất trên màn. Chỉ hiện khi Bản tin buổi sáng hoặc Nhìn lại cuối ngày đang bật.
function BriefCard({ workflow, today }: { workflow: Workflow; today: ReturnType<typeof useToday> }) {
  const [open, setOpen] = useState(false)
  const evening = workflow.id === 'evening'
  const { title, body } = briefText(evening, today)
  const Icon = evening ? Moon : Sun
  return (
    <section aria-label={workflow.title} className="rounded-card border border-brief-border bg-brief-bg p-4 text-brief-text">
      <p className="t-overline flex items-center gap-1.5 text-brief-overline">
        <Icon size={14} aria-hidden="true" />
        {workflow.title} · {workflow.time}
      </p>
      <h2 className="t-title mt-1">{title}</h2>
      <p className="t-small mt-1 text-brief-muted">{body}</p>
      <button type="button" className="t-button press mt-3 inline-flex min-h-11 items-center rounded-full bg-brief-button px-4 text-[#fff]" onClick={() => setOpen(true)}>
        Xem chi tiết
      </button>
      {open && (
        <Dialog open onClose={() => setOpen(false)} title={workflow.title}>
          <ul className="flex flex-col gap-2">
            {summarize(workflow, getData())
              .split('\n')
              .map((line) => {
                const cut = line.indexOf(':')
                return (
                  <li key={line} className="rounded-ctl bg-bg-default px-3 py-2">
                    <p className="t-title">{line.slice(0, cut)}</p>
                    <p className="t-body first-letter:uppercase">{line.slice(cut + 1).trim()}</p>
                  </li>
                )
              })}
          </ul>
          <Link to={`/me/automation/${workflow.id}`} className={linkClass}>
            Đổi giờ, nội dung và xem lịch sử chạy
          </Link>
        </Dialog>
      )}
    </section>
  )
}

function ItemCard({ item }: { item: Item }) {
  const isTask = item.kind === 'task'
  const title = isTask ? item.task.title : item.event.title
  const mira = isTask ? item.task.source === 'mira' : item.event.source === 'mira'
  return (
    <li>
      <Card className="flex min-h-[74px] items-center gap-2 px-3 py-2">
        {isTask ? (
          <Checkbox hideLabel label={`Đánh dấu xong: ${title}`} checked={false} onChange={() => setTaskDone(item.task, true)} />
        ) : (
          <span className="mr-1 inline-flex size-10 shrink-0 items-center justify-center rounded-ctl bg-navy-soft" aria-hidden="true">
            <CalendarDays size={20} />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
          <Link to={isTask ? '/space/tasks' : `/space/calendar?event=${item.event.id}`} className="min-w-0 flex-1 basis-32 rounded-tag py-1">
            <span className="t-title block">{title}</span>
            <span className="t-small block tabular-nums text-text-secondary">{isTask ? (item.task.time ? `Hạn ${item.task.time}` : 'Trong hôm nay') : `${item.event.start}–${item.event.end}`}</span>
          </Link>
          {isImportant(item) ? <ImportantTag /> : mira && <MiraTag />}
        </div>
      </Card>
    </li>
  )
}

// Lối tắt sang Trò chuyện, cố định phía trên thanh tab.
function AskMira() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const ask = () => {
    if (!text.trim()) return
    startChat(text.trim())
    navigate('/chat/thread')
  }
  return (
    <form
      className="mx-auto max-w-[720px] px-4 pb-3 pt-2"
      onSubmit={(event) => {
        event.preventDefault()
        ask()
      }}
    >
      <div className="flex h-[3.25rem] items-center gap-2 rounded-full border border-border-default bg-bg-surface pl-4 pr-1 shadow-card focus-within:border-accent">
        <Sparkle size={20} className="shrink-0 text-accent" />
        <input
          id="ask-mira"
          aria-label="Hỏi MIRA"
          autoComplete="off"
          enterKeyHint="send"
          placeholder={listening ? 'Mình đang nghe…' : 'Hỏi MIRA…'}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="t-body h-full min-w-0 flex-1 bg-transparent placeholder:text-text-secondary"
        />
        {text.trim() ? (
          <IconButton type="submit" label="Gửi" tone="solid">
            <ArrowUp size={20} />
          </IconButton>
        ) : (
          <HoldMic solid onListening={setListening} onText={setText} />
        )}
      </div>
    </form>
  )
}

const greeting = (minutes: number) => (minutes < 11 * 60 ? 'Chào buổi sáng' : minutes < 13 * 60 ? 'Chào buổi trưa' : minutes < 18 * 60 ? 'Chào buổi chiều' : 'Chào buổi tối')

// S06: chỉ trả lời một câu hỏi, hôm nay mình cần chú ý điều gì.
export function HomePage() {
  const navigate = useNavigate()
  const account = useAccount()
  const minutes = useMinutes()
  const checkedIn = useData((data) => data.checkin?.date === addDays(0))
  const workflows = useData((data) => data.workflows)
  const unread = useData((data) => data.notifications.filter((item) => !item.read).length)
  const hasData = useData((data) => data.tasks.length > 0 || data.events.length > 0)
  const today = useToday(minutes)

  const enabled = (id: Workflow['id']) => workflows.find((workflow) => workflow.id === id && workflow.enabled)
  const evening = enabled('evening')
  const brief = evening && fromMinutes(minutes) >= evening.time ? evening : enabled('morning')
  const rest = today.items.length - MAX_ITEMS

  return (
    <Screen
      title={`${greeting(minutes)}, ${account?.name ?? ''}`}
      eyebrow={longDate()}
      actions={
        <IconButton label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'} tone="outline" className="relative" onClick={() => navigate('/notifications')}>
          <Bell size={20} />
          {unread > 0 && <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full border-2 border-bg-surface bg-accent-icon" />}
        </IconButton>
      }
      footer={<AskMira />}
    >
      {today.slow ? <SlowBanner /> : !checkedIn && <CheckinCard />}
      {brief && hasData && <BriefCard workflow={brief} today={today} />}
      <WorkStrip />

      <section aria-labelledby="today-heading">
        <SectionHeading
          id="today-heading"
          title="Hôm nay"
          action={
            <Link to="/space/calendar" className={linkClass}>
              Xem lịch
            </Link>
          }
        />
        {today.items.length > 0 ? (
          <ul className="mt-2 flex flex-col gap-3">
            {today.items.slice(0, MAX_ITEMS).map((item) => (
              <ItemCard key={item.kind === 'task' ? item.task.id : item.event.id} item={item} />
            ))}
          </ul>
        ) : hasData ? (
          <p className="t-body mt-2 text-text-secondary">{today.done ? 'Bạn đã xong hết việc hôm nay rồi.' : 'Hôm nay không còn việc hay lịch nào.'}</p>
        ) : (
          <EmptyState icon={<Sparkle size={32} />} text="Hôm nay chưa có gì. Bạn kể cho mình nghe về tuần này nhé." action={<Button onClick={() => document.getElementById('ask-mira')?.focus()}>Hỏi MIRA</Button>} />
        )}
        {today.hidden > 0 && <p className="t-small mt-3 text-text-secondary">{today.hidden} việc chưa gấp đã được ẩn trong chế độ chậm lại.</p>}
        {rest > 0 && (
          <Link to="/space/tasks" className={linkClass}>
            Còn {rest} mục nữa
          </Link>
        )}
      </section>
    </Screen>
  )
}
