import { CalendarDays, ChevronRight, Moon, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { MiraOrb } from '../../components/MiraOrb'
import { GroupHeading, MetaLine } from '../../components/SourceTag'
import { IconButton } from '../../components/ui/Button'
import { Checkbox, Chip } from '../../components/ui/Controls'
import { Dialog } from '../../components/ui/Dialog'
import { linkClass, Screen } from '../../layout/Screen'
import { useMinutes, useWide } from '../../lib/hooks'
import { createGlide, type Glide } from '../../lib/motion'
import { addDays, cn, fromMinutes, longDate, toMinutes } from '../../lib/utils'
import { isOpenTask, isSlow, occursOn, useEvents } from '../../store/selectors'
import { getData, updateData, useAccount, useData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { CalendarEvent, Mood, Task, Workflow } from '../../store/types'
import { summarize } from '../automation/run'
import { askHere, FEED_ID, findConversation, startCareChat, todayMessages } from '../chat/engine'
import { isSettled, MessageView, QuickReplies } from '../chat/MessageView'
import { WorkList } from '../jobs/WorkList'
import { useWorkSummary } from '../jobs/summary'
import { UpcomingReminders } from '../reminders/ReminderCard'
import { collapseClass, useCompleteTask } from '../space/useCompleteTask'

const MAX_ITEMS = 4

const MOODS: Array<{ value: Mood; reply?: string }> = [
  { value: 'Vui', reply: 'Nghe vui quá, chúc bạn một ngày trôi chảy nhé' },
  { value: 'Bình thường', reply: 'Cảm ơn bạn đã cho mình biết nhé' },
  { value: 'Căng thẳng', reply: 'Mình hiểu, cần gỡ bớt việc thì nhắn mình nhé' },
  // Dòng “Đang chậm lại” hiện ngay và có nút Tắt nên không cần thêm thông báo.
  { value: 'Mệt' },
]

// Một câu hỏi của MIRA, trả lời bằng một chạm hoặc nhắn “hôm nay mình thấy vui”.
function Checkin() {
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
    <section aria-labelledby="checkin-heading">
      <div className="flex items-center justify-between gap-2">
        <h2 id="checkin-heading" className="t-body text-text-secondary">
          Hôm nay bạn thấy thế nào?
        </h2>
        <IconButton label="Bỏ qua check-in hôm nay" className="-mr-3" onClick={() => save(null)}>
          <X size={18} />
        </IconButton>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {MOODS.map(({ value, reply }) => (
          <Chip key={value} className="whitespace-nowrap !px-3.5" onClick={() => save(value, reply)}>
            {value}
          </Chip>
        ))}
      </div>
    </section>
  )
}

function SlowLine() {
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
    <section aria-label="Chế độ chậm lại" className="flex flex-wrap items-center gap-x-4">
      <p className="t-body flex items-center gap-2 text-text-secondary">
        <Moon size={18} className="shrink-0 text-accent" aria-hidden="true" />
        Đang chậm lại, chỉ giữ việc quan trọng
      </p>
      <div className="flex gap-4">
        <button
          type="button"
          className={linkClass}
          onClick={startCareChat}
        >
          Nói với MIRA
        </button>
        <button type="button" className={linkClass} onClick={turnOff}>
          Tắt
          <span className="sr-only"> chế độ chậm lại</span>
        </button>
      </div>
    </section>
  )
}

// MIRA ở giữa thanh trên: quả cầu và một dòng nói MIRA đang thế nào. Có việc chờ thì chạm để mở.
function Presence({ left }: { left: number }) {
  const navigate = useNavigate()
  const { running, waiting } = useWorkSummary()
  const busy = useData((data) => findConversation(data, FEED_ID)?.messages.at(-1)?.status === 'streaming')
  const status = busy ? 'Đang nghĩ…' : waiting ? `${waiting} mục chờ bạn` : running ? `Đang làm ${running} việc` : left ? `Hôm nay còn ${left} mục` : 'Ở đây với bạn'
  const openJobs = waiting > 0 || running > 0
  return (
    <button
      type="button"
      title={openJobs ? 'Xem việc MIRA đang lo' : 'Về đầu màn'}
      onClick={(event) => (openJobs ? navigate('/me/jobs', { state: { from: 'home' } }) : event.currentTarget.closest('.relative')?.querySelector('.overflow-y-auto')?.scrollTo({ top: 0, behavior: 'smooth' }))}
      className="press flex h-12 min-w-0 items-center gap-2.5 rounded-full border border-border-default bg-bg-surface pl-1.5 pr-4 text-left shadow-card"
    >
      <MiraOrb size={36} />
      <span className="min-w-0">
        <span className="t-small block font-medium leading-4">MIRA</span>
        <span role="status" className={cn('t-caption block truncate', waiting && !busy ? 'text-warning' : 'text-text-secondary')}>
          {status}
        </span>
      </span>
    </button>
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

// Câu mở đầu của MIRA. Có Bản tin buổi sáng hay Nhìn lại cuối ngày đang bật thì mở được bản đầy đủ.
function Brief({ workflow, evening, today }: { workflow?: Workflow; evening: boolean; today: ReturnType<typeof useToday> }) {
  const [open, setOpen] = useState(false)
  const { title, body } = briefText(evening, today)
  return (
    <section aria-label="Tóm tắt hôm nay">
      <p className="t-speech">
        {title}. <span className="text-text-secondary">{body}</span>
      </p>
      {workflow && (
        <button type="button" className={cn(linkClass, '-ml-1 gap-1')} onClick={() => setOpen(true)}>
          {workflow.title}
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      )}
      {workflow && open && (
        <Dialog open onClose={() => setOpen(false)} title={`${workflow.title} · ${workflow.time}`}>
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

function TaskRow({ item }: { item: Extract<Item, { kind: 'task' }> }) {
  const { phase, complete } = useCompleteTask(item.task)
  return (
    <li className={collapseClass(phase)}>
      <div className="min-h-0 overflow-hidden">
        <ItemBody item={item} checkbox={<Checkbox hideLabel label={`Đánh dấu xong: ${item.task.title}`} checked={phase !== 'idle'} onChange={complete} />} struck={phase !== 'idle'} />
      </div>
    </li>
  )
}

function ItemRow({ item }: { item: Item }) {
  if (item.kind === 'task') return <TaskRow item={item} />
  return (
    <li>
      <ItemBody item={item} />
    </li>
  )
}

function ItemBody({ item, checkbox, struck }: { item: Item; checkbox?: ReactNode; struck?: boolean }) {
  const isTask = item.kind === 'task'
  const title = isTask ? item.task.title : item.event.title
  const mira = isTask ? item.task.source === 'mira' : item.event.source === 'mira'
  return (
    <div className="flex min-h-14 items-center gap-2 border-b border-border-default py-1.5">
      {checkbox ?? (
        <span className="inline-flex size-11 shrink-0 items-center justify-center text-text-secondary" aria-hidden="true">
          <CalendarDays size={20} />
        </span>
      )}
      <Link to={isTask ? `/space/tasks/${item.task.id}` : `/space/calendar/${item.event.id}?date=${addDays(0)}`} className="min-w-0 flex-1 rounded-tag py-1">
        <span className={cn('t-title block transition-colors duration-300', struck && 'text-text-secondary')}>
          <span className={cn('strike', struck && 'strike-on')}>{title}</span>
        </span>
        <MetaLine
          parts={[
            isImportant(item) && { text: 'Quan trọng', tone: 'warning' },
            mira && { text: 'MIRA tạo', tone: 'accent' },
            { text: isTask ? (item.task.time ? `Hạn ${item.task.time}` : 'Trong hôm nay') : `${item.event.start}–${item.event.end}` },
          ]}
        />
      </Link>
    </div>
  )
}

const greeting = (minutes: number) => (minutes < 11 * 60 ? 'Chào buổi sáng' : minutes < 13 * 60 ? 'Chào buổi trưa' : minutes < 18 * 60 ? 'Chào buổi chiều' : 'Chào buổi tối')

function TodayList({ today, hasData }: { today: ReturnType<typeof useToday>; hasData: boolean }) {
  const rest = today.items.length - MAX_ITEMS
  if (!hasData) return null
  return (
    <section aria-labelledby="today-heading" className="mt-2">
      <GroupHeading
        id="today-heading"
        title="Hôm nay"
        count={today.items.length}
        action={
          <Link to="/space/calendar" aria-label="Xem lịch" title="Xem lịch" className="-mr-2 inline-flex size-11 items-center justify-center rounded-full text-text-secondary hover:bg-bg-muted hover:text-text-primary">
            <CalendarDays size={20} aria-hidden="true" />
          </Link>
        }
      />
      {today.items.length > 0 ? (
        <ul className="mt-1 flex flex-col">
          {today.items.slice(0, MAX_ITEMS).map((item) => (
            <ItemRow key={item.kind === 'task' ? item.task.id : item.event.id} item={item} />
          ))}
        </ul>
      ) : (
        <p className="t-body mt-2 text-text-secondary">{today.done ? 'Bạn đã xong hết việc hôm nay rồi.' : 'Hôm nay không còn việc hay lịch nào.'}</p>
      )}
      {today.hidden > 0 && <p className="t-small mt-3 text-text-secondary">{today.hidden} việc chưa gấp đã được ẩn trong chế độ chậm lại.</p>}
      {rest > 0 && (
        <Link to="/space/tasks" className={linkClass}>
          Còn {rest} mục nữa
        </Link>
      )}
    </section>
  )
}

// Phần hôm nay của cuộc trò chuyện chính, nối ngay dưới lời mở đầu của MIRA.
function TodayThread() {
  const feed = useData((data) => findConversation(data, FEED_ID))
  const messages = useMemo(() => todayMessages(feed), [feed])
  const listRef = useRef<HTMLDivElement>(null)
  const glideRef = useRef<Glide>(null)
  const follow = useRef(true)
  const last = messages[messages.length - 1]
  const busy = last?.status === 'streaming'
  const older = (feed?.messages.length ?? 0) > messages.length

  const unread = feed?.unread ?? false
  useEffect(() => {
    if (!unread) return
    updateData((data) => {
      const current = findConversation(data, FEED_ID)
      if (current) current.unread = false
      for (const item of data.notifications) if (item.kind === 'message' && item.to === '/') item.read = true
    })
  }, [unread])

  // Có tin mới thì cuộn theo; người dùng tự kéo lên đọc lại thì thôi.
  useEffect(() => {
    const list = listRef.current
    const scroller = list?.closest<HTMLElement>('.overflow-y-auto')
    if (!list || !scroller) return
    const glide = createGlide(scroller)
    glideRef.current = glide
    // Khối ô nhắn cao lên khi bàn phím đóng và thanh đáy hiện lại, nên cũng phải cuộn theo nó.
    const observer = new ResizeObserver(() => follow.current && glide.follow())
    observer.observe(list)
    const dock = document.querySelector('[data-dock]')
    if (dock) observer.observe(dock)
    const release = () => {
      follow.current = false
    }
    scroller.addEventListener('wheel', release, { passive: true })
    scroller.addEventListener('touchmove', release, { passive: true })
    return () => {
      glide.destroy()
      observer.disconnect()
      scroller.removeEventListener('wheel', release)
      scroller.removeEventListener('touchmove', release)
    }
  }, [messages.length === 0])
  // Vừa vào màn thì đứng sẵn ở tin cuối; có tin mới thì trượt êm tới.
  const shown = useRef(0)
  useEffect(() => {
    if (!messages.length) return
    follow.current = true
    if (shown.current || messages.length <= 2) glideRef.current?.follow()
    else glideRef.current?.jump()
    shown.current = messages.length
  }, [messages.length])

  if (!messages.length) {
    return older ? (
      <Link to={`/chat/thread?c=${FEED_ID}`} className={cn(linkClass, '-ml-1 self-start')}>
        Xem tin những ngày trước
      </Link>
    ) : null
  }
  const previous = messages[messages.length - 2]
  const regenerable = !busy && last.role === 'mira' && previous?.role === 'user' && !last.acted && !isSettled(last.card)
  return (
    <section aria-label="Cuộc trò chuyện hôm nay" className="mt-3">
      <div ref={listRef} className="flex flex-col gap-4">
        {messages.map((message, index) => (
          <MessageView
            key={message.id}
            bare
            message={message}
            conversationId={FEED_ID}
            busy={busy}
            regenerable={regenerable && message === last}
            editable={regenerable && message === previous}
            nextMessageId={messages[index + 1]?.id}
          />
        ))}
        <QuickReplies message={last} onPick={askHere} />
      </div>
    </section>
  )
}

// Màn rộng: việc MIRA đang lo và hôm nay nằm cố định bên phải cuộc trò chuyện.
function WorkPanel({ children }: { children: ReactNode }) {
  return (
    <aside aria-label="Việc đang theo dõi" className="h-full w-[340px] shrink-0 overflow-y-auto border-l border-border-default px-5 pb-6 pt-4">
      <WorkList />
      {children}
    </aside>
  )
}

// S06: MIRA mở lời về hôm nay, rồi cả ngày trò chuyện tiếp ngay tại đây.
export function HomePage() {
  const account = useAccount()
  const wide = useWide()
  const minutes = useMinutes()
  const checkedIn = useData((data) => data.checkin?.date === addDays(0))
  const workflows = useData((data) => data.workflows)
  const hasData = useData((data) => data.tasks.length > 0 || data.events.length > 0)
  const today = useToday(minutes)

  const enabled = (id: Workflow['id']) => workflows.find((workflow) => workflow.id === id && workflow.enabled)
  const night = enabled('evening')
  const evening = Boolean(night && fromMinutes(minutes) >= night.time)
  const brief = evening ? night : enabled('morning')
  const list = <TodayList today={today} hasData={hasData} />

  return (
    <div className="flex h-full">
      <div className="h-full min-w-0 flex-1">
        <Screen
          title={`${greeting(minutes)}, ${account?.name ?? ''}`}
          center={<Presence left={today.items.length} />}
          eyebrow={longDate()}
        >
          {hasData ? (
            <Brief workflow={brief} evening={evening} today={today} />
          ) : (
            <p className="t-speech">
              Hôm nay chưa có gì. <span className="text-text-secondary">Bạn kể cho mình nghe về tuần này nhé, mình sắp xếp giúp.</span>
            </p>
          )}
          {today.slow ? <SlowLine /> : !checkedIn && <Checkin />}
          {!wide && <UpcomingReminders />}
          {!wide && list}
          <TodayThread />
        </Screen>
      </div>
      {wide && <WorkPanel>
          <UpcomingReminders />
          {list}
        </WorkPanel>}
    </div>
  )
}
