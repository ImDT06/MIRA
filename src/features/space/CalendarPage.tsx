import { ChevronLeft, ChevronRight, CircleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button, IconButton } from '../../components/ui/Button'
import { Checkbox } from '../../components/ui/Controls'
import { ConfirmDelete, Dialog } from '../../components/ui/Dialog'
import { DateField, Field, FieldError, TimeField } from '../../components/ui/Field'
import { useMinutes } from '../../lib/hooks'
import { addDays, cn, dayMonth, fromMinutes, parseISODate, shiftISODate, toMinutes, uid, weekDates, WEEKDAYS, WEEKDAYS_SHORT } from '../../lib/utils'
import { occursOn, useEvents } from '../../store/selectors'
import { getData, updateData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { CalendarEvent } from '../../store/types'
import { SpaceScreen } from './SpaceScreen'

const HOUR_HEIGHT = 52
const SOURCE_LABEL: Record<CalendarEvent['source'], string> = { google: 'Google', mira: 'MIRA tạo', user: 'Bạn tạo' }
// Màu theo nguồn, luôn kèm nhãn chữ (D3 mục 14).
const SOURCE_STYLE: Record<CalendarEvent['source'], string> = {
  // Như Claude Duet: màu chỉ cho nghĩa. Việc MIRA tạo mang tím thương hiệu, còn lại trung tính; vạch trái giúp phân biệt khi ô hẹp.
  mira: 'border-l-[3px] border-accent bg-accent-soft text-accent-strong',
  google: 'border-l-[3px] border-text-secondary/40 bg-bg-muted text-text-primary',
  user: 'border border-l-[3px] border-border-default border-l-text-primary/60 bg-bg-surface text-text-primary',
}

const overlaps = (a: Pick<CalendarEvent, 'start' | 'end'>, b: Pick<CalendarEvent, 'start' | 'end'>) =>
  toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end)

// Sự kiện trùng giờ được xếp thành các làn cạnh nhau, tính riêng cho từng cụm trùng.
function layoutDay(events: CalendarEvent[]) {
  const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start))
  const placed: Array<{ event: CalendarEvent; lane: number; lanes: number }> = []
  let cluster: typeof placed = []
  let clusterEnd = -1

  const closeCluster = () => {
    const lanes = Math.max(0, ...cluster.map((item) => item.lane)) + 1
    for (const item of cluster) item.lanes = lanes
    placed.push(...cluster)
    cluster = []
  }

  for (const event of sorted) {
    if (toMinutes(event.start) >= clusterEnd) {
      closeCluster()
      clusterEnd = -1
    }
    const used = cluster.filter((item) => overlaps(item.event, event)).map((item) => item.lane)
    let lane = 0
    while (used.includes(lane)) lane++
    cluster.push({ event, lane, lanes: 1 })
    clusterEnd = Math.max(clusterEnd, toMinutes(event.end))
  }
  closeCluster()
  return placed
}

interface EventForm {
  id?: string
  title: string
  date: string
  start: string
  end: string
  recurring: boolean
  source: CalendarEvent['source']
}

const nextFreeStart = (others: CalendarEvent[], form: EventForm) => {
  const duration = toMinutes(form.end) - toMinutes(form.start)
  let start = toMinutes(form.start)
  for (let guard = 0; guard < 96 && start + duration <= 24 * 60; guard++) {
    const candidate = { start: fromMinutes(start), end: fromMinutes(start + duration) }
    const blocking = others.find((event) => overlaps(event, candidate))
    if (!blocking) return candidate
    start = toMinutes(blocking.end)
  }
  return null
}

// Thao tác người dùng tự làm được lưu ngay, không qua thẻ Xem trước và không ghi vào Nhật ký của MIRA (FR-04).
function applyEvent(form: EventForm) {
  const previous = getData().events.find((event) => event.id === form.id)
  const id = form.id ?? uid()
  updateData((data) => {
    const next: CalendarEvent = {
      id,
      title: form.title.trim(),
      date: form.date,
      weekday: parseISODate(form.date).getDay(),
      start: form.start,
      end: form.end,
      recurring: form.recurring,
      source: form.source,
    }
    data.events = [...data.events.filter((event) => event.id !== id), next]
  })
  toast(previous ? 'Đã cập nhật sự kiện' : 'Đã tạo 1 sự kiện', () =>
    updateData((data) => {
      data.events = data.events.filter((event) => event.id !== id)
      if (previous) data.events.push(previous)
    }),
  )
}

function removeEvent(event: CalendarEvent) {
  updateData((data) => {
    data.events = data.events.filter((item) => item.id !== event.id)
  })
  toast('Đã xóa sự kiện', () =>
    updateData((data) => {
      data.events.push(event)
    }),
  )
}

function EventSheet({ initial, onClose }: { initial: EventForm; onClose: () => void }) {
  const events = useEvents()
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState<{ title?: string; end?: string }>({})
  const [deleting, setDeleting] = useState(false)

  const others = useMemo(() => {
    if (!form.date) return []
    return events.filter((event) => event.id !== form.id && occursOn(event, form.date))
  }, [events, form.date, form.id])

  const validTime = toMinutes(form.end) > toMinutes(form.start)
  const clash = validTime ? others.find((event) => overlaps(event, form)) : undefined
  const suggestion = clash ? nextFreeStart(others, form) : null

  const existing = initial.id ? events.find((event) => event.id === initial.id) : undefined

  const save = () => {
    const next: typeof errors = {}
    if (!form.title.trim()) next.title = 'Bạn đặt tên cho sự kiện này nhé.'
    if (!validTime) next.end = 'Giờ kết thúc cần sau giờ bắt đầu.'
    setErrors(next)
    if (next.title || next.end) return
    applyEvent(form)
    onClose()
  }

  if (deleting && existing) {
    return (
      <ConfirmDelete
        title="Xóa sự kiện này?"
        confirmLabel="Xóa"
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          removeEvent(existing)
          onClose()
        }}
      >
        “{existing.title}” sẽ bị xóa{existing.recurring && ', kể cả các tuần lặp lại'}{existing.source === 'google' && ' khỏi Google Calendar'}.
      </ConfirmDelete>
    )
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={existing ? 'Sửa sự kiện' : 'Thêm sự kiện'}
      footer={
        <>
          {existing && (
            <Button variant="danger" onClick={() => setDeleting(true)}>
              Xóa
            </Button>
          )}
          <Button onClick={save}>Lưu</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Tên sự kiện" autoFocus={!existing} value={form.title} error={errors.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
        <DateField label="Ngày" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <TimeField label="Bắt đầu" value={form.start} onChange={(event) => setForm({ ...form, start: event.target.value })} />
          <div>
            <TimeField label="Kết thúc" value={form.end} onChange={(event) => setForm({ ...form, end: event.target.value })} />
            {errors.end && <FieldError>{errors.end}</FieldError>}
          </div>
        </div>
        {existing && <p className="t-small text-text-secondary">Nguồn: {SOURCE_LABEL[existing.source]}</p>}
        <Checkbox label="Lặp lại hằng tuần" checked={form.recurring} onChange={(recurring) => setForm({ ...form, recurring })} />
        {clash && (
          <div className="t-small rounded-ctl bg-warning-soft p-3 text-warning" role="status">
            <p className="flex items-start gap-2">
              <CircleAlert size={20} className="shrink-0" aria-hidden="true" />
              Trùng với “{clash.title}” ({clash.start}–{clash.end}).
            </p>
            {suggestion && (
              <Button variant="secondary" small className="mt-2" onClick={() => setForm({ ...form, ...suggestion })}>
                Đổi sang {suggestion.start}–{suggestion.end}
              </Button>
            )}
          </div>
        )}
      </div>
    </Dialog>
  )
}

interface DayColumnProps {
  date: string
  events: CalendarEvent[]
  from: number
  hours: number
  minutes: number
  highlightId: string | null
  onOpen: (event: CalendarEvent) => void
}

function DayColumn({ date, events, from, hours, minutes, highlightId, onOpen }: DayColumnProps) {
  const placed = useMemo(() => layoutDay(events.filter((event) => occursOn(event, date))), [events, date])
  const isToday = date === addDays(0)
  const offset = (value: number) => ((value - from * 60) / 60) * HOUR_HEIGHT
  return (
    <div className={cn('relative min-w-0 flex-1 border-l border-grid-line', isToday && 'bg-bg-muted/50')} style={{ height: HOUR_HEIGHT * hours }}>
      {Array.from({ length: hours }, (_, hour) => (
        <div key={hour} className="border-b border-grid-line" style={{ height: HOUR_HEIGHT }} />
      ))}
      {isToday && minutes >= from * 60 && minutes <= (from + hours) * 60 && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-[5] h-0.5 bg-coral" style={{ top: offset(minutes) }}>
          <span className="absolute -left-1 -top-[3px] size-2 rounded-full bg-coral" />
        </div>
      )}
      {placed.map(({ event, lane, lanes }) => {
        const height = Math.max(offset(toMinutes(event.end)) - offset(toMinutes(event.start)) - 2, 24)
        return (
          <button
            key={event.id}
            type="button"
            onClick={() => onOpen(event)}
            aria-label={`${event.title}, ${WEEKDAYS[parseISODate(date).getDay()]}, ${event.start} đến ${event.end}, ${SOURCE_LABEL[event.source]}`}
            title={`${event.title}, ${event.start}–${event.end}, ${SOURCE_LABEL[event.source]}`}
            className={cn(
              'absolute z-[1] flex flex-col overflow-hidden rounded-tag px-[3px] py-0.5 text-left md:px-2',
              SOURCE_STYLE[event.source],
              highlightId === event.id && 'outline-2 outline-offset-1 outline-accent',
            )}
            style={{ top: offset(toMinutes(event.start)), height, left: `calc(${(lane / lanes) * 100}% + 1px)`, width: `calc(${100 / lanes}% - 2px)` }}
          >
            {/* Cột trên điện thoại chỉ rộng khoảng 46 px nên tên được xuống dòng; tên đầy đủ nằm trong sheet. */}
            <span className={cn('t-caption font-semibold break-words max-md:text-[0.6875rem] max-md:leading-[0.875rem]', height < 40 ? 'line-clamp-1' : height < 70 ? 'line-clamp-2' : 'line-clamp-3')}>{event.title}</span>
            {height >= 50 && <span className="t-caption mt-auto opacity-90 max-md:text-[0.6875rem] max-md:leading-[0.875rem]">{SOURCE_LABEL[event.source]}</span>}
          </button>
        )
      })}
    </div>
  )
}

const findClash = (events: CalendarEvent[], dates: string[]) => {
  for (const date of dates) {
    const day = events.filter((event) => occursOn(event, date)).sort((a, b) => a.start.localeCompare(b.start))
    for (const [index, event] of day.entries()) {
      const other = day.slice(index + 1).find((candidate) => overlaps(event, candidate))
      if (other) return { date, event, other }
    }
  }
  return null
}

// S14, chỉ có dạng tuần.
export function CalendarPage() {
  const events = useEvents()
  const minutes = useMinutes()
  const [params] = useSearchParams()
  const highlightId = params.get('event')
  const today = addDays(0)
  const [anchor, setAnchor] = useState(params.get('date') ?? today)
  const [form, setForm] = useState<EventForm | null>(null)

  const dates = useMemo(() => weekDates(anchor), [anchor])
  const week = useMemo(() => events.filter((event) => dates.some((date) => occursOn(event, date))), [events, dates])
  const clash = useMemo(() => findClash(week, dates), [week, dates])
  // Mặc định 07:00–22:00, chỉ nới ra khi tuần đó có sự kiện sớm hoặc muộn hơn.
  const from = Math.min(7, ...week.map((event) => Math.floor(toMinutes(event.start) / 60)))
  const to = Math.max(22, ...week.map((event) => Math.ceil(toMinutes(event.end) / 60)))

  const open = (event: CalendarEvent, date: string) =>
    setForm({ id: event.id, title: event.title, date: event.date ?? date, start: event.start, end: event.end, recurring: event.recurring, source: event.source })
  const create = () => setForm({ title: '', date: dates.includes(today) ? today : dates[0], start: '09:00', end: '10:00', recurring: false, source: 'user' })

  return (
    <SpaceScreen tab="calendar" addLabel="Thêm sự kiện" onAdd={create} wide>
      <div className="flex items-center justify-between gap-2">
        <div className="-ml-2 flex items-center">
          <IconButton label="Tuần trước" onClick={() => setAnchor(shiftISODate(anchor, -7))}>
            <ChevronLeft size={20} />
          </IconButton>
          <h2 className="t-title min-w-[116px] text-center tabular-nums" aria-live="polite">
            {dayMonth(dates[0])} – {dayMonth(dates[6])}
          </h2>
          <IconButton label="Tuần sau" onClick={() => setAnchor(shiftISODate(anchor, 7))}>
            <ChevronRight size={20} />
          </IconButton>
        </div>
        {!dates.includes(today) && (
          <Button variant="secondary" small onClick={() => setAnchor(today)}>
            Tuần này
          </Button>
        )}
      </div>

      {clash && (
        <button type="button" onClick={() => open(clash.other, clash.date)} className="t-small flex min-h-11 items-start gap-2 rounded-ctl bg-warning-soft px-4 py-3 text-left text-warning">
          <CircleAlert size={18} className="mt-px shrink-0" aria-hidden="true" />
          <span>
            {WEEKDAYS[parseISODate(clash.date).getDay()]}: “{clash.event.title}” trùng giờ với “{clash.other.title}”. Chạm để đổi giờ.
          </span>
        </button>
      )}

      <div className="rounded-card bg-bg-surface">
        <div className="sticky top-[calc(var(--safe-top)+128px)] z-[6] flex rounded-t-card border-b border-grid-line bg-bg-surface">
          <div className="w-9 shrink-0" />
          {dates.map((date) => (
            <div key={date} aria-current={date === today ? 'date' : undefined} className="min-w-0 flex-1 py-1.5 text-center">
              <span className="t-caption block text-text-secondary">{WEEKDAYS_SHORT[parseISODate(date).getDay()]}</span>
              <span className={cn('t-small mt-0.5 inline-flex size-7 items-center justify-center rounded-full font-semibold tabular-nums', date === today && 'bg-accent-soft text-accent-strong ring-1 ring-accent')}>{Number(date.slice(8))}</span>
            </div>
          ))}
        </div>
        <div className="flex overflow-hidden rounded-b-card">
          <div className="w-9 shrink-0" aria-hidden="true">
            {Array.from({ length: to - from }, (_, index) => (
              <div key={index} className="t-caption pt-0.5 text-center tabular-nums text-text-secondary" style={{ height: HOUR_HEIGHT }}>
                {String(from + index).padStart(2, '0')}
              </div>
            ))}
          </div>
          {dates.map((date) => (
            <DayColumn key={date} date={date} events={week} from={from} hours={to - from} minutes={minutes} highlightId={highlightId} onOpen={(event) => open(event, date)} />
          ))}
        </div>
      </div>
      {week.length === 0 && <p className="t-body text-center text-text-secondary">Tuần này chưa có lịch nào. Bấm “+” để thêm, hoặc nhờ MIRA xếp lịch.</p>}

      {form && <EventSheet initial={form} onClose={() => setForm(null)} />}
    </SpaceScreen>
  )
}
