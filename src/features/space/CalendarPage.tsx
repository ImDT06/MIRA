import { ChevronLeft, ChevronRight, CircleAlert, Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { MetaLine } from '../../components/SourceTag'
import { Button, IconButton } from '../../components/ui/Button'
import { Checkbox } from '../../components/ui/Controls'
import { ConfirmDelete, Dialog } from '../../components/ui/Dialog'
import { DateField, Field, FieldError, TimeField } from '../../components/ui/Field'
import { MEDIUM, useMedia, useMinutes } from '../../lib/hooks'
import { addDays, cn, dayMonth, fromMinutes, parseISODate, shiftISODate, toMinutes, uid, weekDates, WEEKDAYS, WEEKDAYS_SHORT } from '../../lib/utils'
import { occursOn, useEvents } from '../../store/selectors'
import { getData, updateData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { CalendarEvent } from '../../store/types'
import { SpaceScreen } from './SpaceScreen'

const HOUR_HEIGHT = 52
export const SOURCE_LABEL: Record<CalendarEvent['source'], string> = { google: 'Google', mira: 'MIRA tạo', user: 'Bạn tạo' }
// Màu theo nguồn, luôn kèm nhãn chữ (D3 mục 14).
const SOURCE_STYLE: Record<CalendarEvent['source'], string> = {
  // Việc MIRA tạo mang tím thương hiệu, còn lại trung tính.
  mira: 'bg-accent-soft text-accent-strong',
  google: 'bg-bg-muted text-text-primary',
  user: 'border border-border-default bg-bg-surface text-text-primary',
}
const SOURCE_BAR: Record<CalendarEvent['source'], string> = { mira: 'bg-accent', google: 'bg-text-secondary/40', user: 'bg-text-primary/70' }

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

export function EventSheet({ initial, onClose, onRemoved }: { initial: EventForm; onClose: () => void; onRemoved?: () => void }) {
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
          onRemoved?.()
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
    <div className={cn('relative min-w-0 flex-1 border-l border-grid-line/60', isToday && 'bg-accent-soft/35')} style={{ height: HOUR_HEIGHT * hours }}>
      {Array.from({ length: hours }, (_, hour) => (
        <div key={hour} className="border-b border-grid-line/60" style={{ height: HOUR_HEIGHT }} />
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
              'absolute z-[1] flex flex-col overflow-hidden rounded-[10px] px-2 py-1 text-left transition-[filter] hover:brightness-[0.97]',
              SOURCE_STYLE[event.source],
              highlightId === event.id && 'outline-2 outline-offset-1 outline-accent',
            )}
            style={{ top: offset(toMinutes(event.start)), height, left: `calc(${(lane / lanes) * 100}% + 1px)`, width: `calc(${100 / lanes}% - 2px)` }}
          >
            <span className={cn('t-caption break-words', height < 40 ? 'line-clamp-1' : 'line-clamp-2')}>{event.title}</span>
            {height >= 50 && <span className="t-caption truncate font-normal tabular-nums opacity-80">{event.start}</span>}
            {height >= 70 && <span className="t-caption mt-auto truncate font-normal opacity-80">{SOURCE_LABEL[event.source]}</span>}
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

export const duration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours && `${hours} tiếng`, rest && `${rest} phút`].filter(Boolean).join(' ')
}
const eventsOn = (events: CalendarEvent[], date: string) => events.filter((event) => occursOn(event, date)).sort((a, b) => a.start.localeCompare(b.start))
const dayTitle = (date: string) => {
  const name = WEEKDAYS[parseISODate(date).getDay()]
  const near = date === addDays(0) ? 'Hôm nay' : date === addDays(1) ? 'Ngày mai' : date === addDays(-1) ? 'Hôm qua' : null
  return near ?? `${name}, ${dayMonth(date)}`
}

interface EventRowProps {
  event: CalendarEvent
  date: string
  note?: string
  past?: boolean
  highlight?: boolean
  onOpen: (event: CalendarEvent, date: string) => void
}

function EventRow({ event, date, note, past, highlight, onOpen }: EventRowProps) {
  return (
    <button type="button" onClick={() => onOpen(event, date)} className={cn('flex w-full items-stretch gap-3 px-4 py-3 text-left transition-colors hover:bg-bg-muted/60', highlight && 'bg-accent-soft/50')}>
      <span className={cn('t-small w-11 shrink-0 pt-0.5 tabular-nums', past && 'text-text-secondary')}>
        <span className={cn('block', !past && 'font-medium')}>{event.start}</span>
        <span className="sr-only"> đến </span>
        <span className="block text-text-secondary">{event.end}</span>
      </span>
      <span aria-hidden="true" className={cn('w-1 shrink-0 rounded-full', SOURCE_BAR[event.source], past && 'opacity-40')} />
      <span className="min-w-0 flex-1">
        <span className={cn('t-title block', past && 'font-normal text-text-secondary')}>{event.title}</span>
        <MetaLine parts={[note ? { text: note, tone: 'danger' } : null, { text: SOURCE_LABEL[event.source], tone: event.source === 'mira' ? 'accent' : 'muted' }, event.recurring && { text: 'Hằng tuần' }]} />
      </span>
    </button>
  )
}

interface WeekProps {
  dates: string[]
  events: CalendarEvent[]
  selected: string
  onSelect: (date: string) => void
  onShift: (days: number) => void
}

// Dải bảy ngày: chạm để chọn, vuốt ngang để sang tuần khác. Chấm nhỏ cho biết ngày nào có lịch.
function WeekStrip({ dates, events, selected, onSelect, onShift }: WeekProps) {
  const start = useRef<{ x: number; y: number } | null>(null)
  const today = addDays(0)
  return (
    <div
      role="group"
      aria-label="Chọn ngày trong tuần"
      className="relative -mx-1 mb-2 flex touch-pan-y"
      onTouchStart={(event) => {
        start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }
      }}
      onTouchEnd={(event) => {
        if (!start.current) return
        const dx = event.changedTouches[0].clientX - start.current.x
        const dy = event.changedTouches[0].clientY - start.current.y
        start.current = null
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) onShift(dx < 0 ? 7 : -7)
      }}
    >
      <span aria-hidden="true" className="nav-pill pointer-events-none absolute inset-y-0 left-0 flex w-[14.2857%] justify-center" style={{ transform: `translateX(${dates.indexOf(selected) * 100}%)` }}>
        <span className="h-full w-11 rounded-[22px] bg-text-primary" />
      </span>
      {dates.map((date) => {
        const own = eventsOn(events, date)
        const on = date === selected
        return (
          <button
            key={date}
            type="button"
            aria-pressed={on}
            aria-current={date === today ? 'date' : undefined}
            aria-label={`${WEEKDAYS[parseISODate(date).getDay()]} ${dayMonth(date)}, ${own.length ? `${own.length} lịch` : 'trống'}`}
            onClick={() => onSelect(date)}
            className={cn('relative flex h-[68px] min-w-0 flex-1 flex-col items-center justify-center rounded-[22px] transition-colors duration-200', on ? 'text-bg-default' : date === today ? 'text-accent' : 'text-text-primary')}
          >
            <span className={cn('t-caption', !on && date !== today && 'text-text-secondary', on && 'opacity-75')}>{WEEKDAYS_SHORT[parseISODate(date).getDay()]}</span>
            <span className="t-title tabular-nums">{Number(date.slice(8))}</span>
            <span aria-hidden="true" className="mt-0.5 flex h-1 gap-[3px]">
              {own.slice(0, 3).map((event) => (
                <span key={event.id} className={cn('size-1 rounded-full', on ? 'bg-current opacity-80' : event.source === 'mira' ? 'bg-accent' : 'bg-text-secondary/60')} />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}

interface DayAgendaProps {
  date: string
  events: CalendarEvent[]
  minutes: number
  highlightId: string | null
  onOpen: (event: CalendarEvent, date: string) => void
  onAdd: (date: string, start: string, end: string) => void
}

// Một ngày đọc từ trên xuống: lịch đủ tên và giờ, khoảng trống ở giữa bấm được để thêm lịch.
function DayAgenda({ date, events, minutes, highlightId, onOpen, onAdd }: DayAgendaProps) {
  const own = eventsOn(events, date)
  const today = date === addDays(0)
  const left = today ? own.filter((event) => toMinutes(event.end) > minutes).length : own.length
  const summary = !own.length ? 'Trống cả ngày' : today ? (left ? `Còn ${left} lịch` : 'Đã xong lịch hôm nay') : `${own.length} lịch`
  // Vạch giờ hiện tại nằm trước lịch đầu tiên chưa bắt đầu, trừ khi đang ở giữa một lịch.
  const ongoing = today && own.some((event) => toMinutes(event.start) <= minutes && minutes < toMinutes(event.end))
  const nowAt = today && !ongoing && own.length ? own.filter((event) => toMinutes(event.end) <= minutes).length : -1
  const now = (
    <li key="now" className="flex items-center gap-3 px-4 pb-3 pt-1" aria-label={`Bây giờ là ${fromMinutes(minutes)}`}>
      <span className="t-caption w-11 shrink-0 tabular-nums text-danger">{fromMinutes(minutes)}</span>
      <span aria-hidden="true" className="relative h-0.5 flex-1 rounded-full bg-coral">
        <span className="absolute -left-[1px] -top-[3px] size-2 rounded-full bg-coral" />
      </span>
    </li>
  )
  let busyUntil = 0
  return (
    <section aria-labelledby="day-heading" className="message-in">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="day-heading" className="t-h2">
          {dayTitle(date)}
        </h2>
        <p className="t-small text-text-secondary">{summary}</p>
      </div>
      {own.length ? (
        <ul className="overflow-hidden rounded-card border border-border-default bg-bg-surface">
          {own.map((event, index) => {
            const from = toMinutes(event.start)
            const gap = index ? from - busyUntil : 0
            const free = gap >= 60 && date >= addDays(0) && !(today && from <= minutes) ? Math.max(busyUntil, today ? Math.ceil(minutes / 15) * 15 : 0) : -1
            busyUntil = Math.max(busyUntil, toMinutes(event.end))
            return [
              index === nowAt && now,
              free >= 0 && from - free >= 60 && (
                <li key={`${event.id}-free`}>
                  <button type="button" onClick={() => onAdd(date, fromMinutes(free), fromMinutes(free + 60))} className="t-small flex min-h-11 w-full items-center gap-3 px-4 text-left text-text-secondary transition-colors hover:bg-bg-muted/60">
                    <span className="flex w-11 shrink-0 justify-start" aria-hidden="true">
                      <Plus size={16} />
                    </span>
                    <span aria-hidden="true" className="h-5 w-1 shrink-0 bg-[radial-gradient(circle,var(--grid-line)_1.5px,transparent_1.6px)] bg-[length:4px_7px]" />
                    Trống {duration(from - free)}
                    <span className="sr-only">, thêm lịch lúc {fromMinutes(free)}</span>
                  </button>
                </li>
              ),
              <li key={event.id}>
                <EventRow event={event} date={date} past={today ? toMinutes(event.end) <= minutes : date < addDays(0)} note={today && from <= minutes && minutes < toMinutes(event.end) ? 'Đang diễn ra' : undefined} highlight={highlightId === event.id} onOpen={onOpen} />
              </li>,
            ]
          })}
          {nowAt === own.length && now}
        </ul>
      ) : (
        <button type="button" onClick={() => onAdd(date, '09:00', '10:00')} className="t-body flex min-h-16 w-full items-center gap-3 rounded-card border border-border-default bg-bg-surface px-4 text-left text-text-secondary transition-colors hover:bg-bg-muted/60">
          <Plus size={20} aria-hidden="true" />
          Thêm lịch cho ngày này
        </button>
      )}
    </section>
  )
}

// Những ngày sau đó trong cùng tuần, để vẫn nhìn được cả tuần.
function RestOfWeek({ dates, events, highlightId, onOpen }: { dates: string[]; events: CalendarEvent[]; highlightId: string | null; onOpen: (event: CalendarEvent, date: string) => void }) {
  const days = dates.map((date) => ({ date, own: eventsOn(events, date) })).filter(({ own }) => own.length)
  if (!days.length) return null
  return (
    <section aria-labelledby="rest-heading" className="mt-3">
      <h2 id="rest-heading" className="t-h2 mb-2">
        Tiếp theo trong tuần
      </h2>
      <div className="flex flex-col gap-4">
        {days.map(({ date, own }) => (
          <div key={date}>
            <h3 className="t-small mb-1.5 font-medium text-text-secondary">{dayTitle(date)}</h3>
            <ul className="overflow-hidden rounded-card border border-border-default bg-bg-surface">
              {own.map((event) => (
                <li key={event.id}>
                  <EventRow event={event} date={date} past={date < addDays(0)} highlight={highlightId === event.id} onOpen={onOpen} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

// S14, dạng tuần. Điện thoại: dải bảy ngày và lịch đọc theo hàng, vì bảy cột chỉ còn 45 px mỗi cột, không đủ cho tên.
// Từ 768 px: lưới tuần theo giờ.
export function CalendarPage() {
  const events = useEvents()
  const minutes = useMinutes()
  const grid = useMedia(MEDIUM)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const today = addDays(0)
  // Ngày đang chọn nằm trên địa chỉ, để mở một lịch rồi quay lại vẫn đúng ngày đó.
  const selected = params.get('date') ?? today
  const setSelected = (date: string) => setParams({ date }, { replace: true })
  const [highlightId, setHighlightId] = useState(params.get('event'))
  const [form, setForm] = useState<EventForm | null>(null)

  const dates = useMemo(() => weekDates(selected), [selected])
  const week = useMemo(() => events.filter((event) => dates.some((date) => occursOn(event, date))), [events, dates])
  const clash = useMemo(() => findClash(week, dates), [week, dates])
  // Mặc định 07:00–22:00, chỉ nới ra khi tuần đó có sự kiện sớm hoặc muộn hơn.
  const from = Math.min(7, ...week.map((event) => Math.floor(toMinutes(event.start) / 60)))
  const to = Math.max(22, ...week.map((event) => Math.ceil(toMinutes(event.end) / 60)))

  // Vừa thêm một lịch (bằng nút hay bằng lời) thì chuyển tới đúng ngày đó và làm nổi nó lên.
  const known = useRef(new Set(events.map((event) => event.id)))
  useEffect(() => {
    const added = events.filter((event) => !known.current.has(event.id))
    known.current = new Set(events.map((event) => event.id))
    if (added.length !== 1) return
    setHighlightId(added[0].id)
    if (added[0].date) setParams({ date: added[0].date }, { replace: true })
  }, [events, setParams])

  const open = (event: CalendarEvent, date: string) => void navigate(`/space/calendar/${event.id}?date=${date}`)
  const edit = (event: CalendarEvent, date: string) =>
    setForm({ id: event.id, title: event.title, date: event.date ?? date, start: event.start, end: event.end, recurring: event.recurring, source: event.source })
  const create = (date = selected, start = '09:00', end = '10:00') => setForm({ title: '', date, start, end, recurring: false, source: 'user' })
  const shift = (days: number) => setSelected(shiftISODate(selected, days))
  const month = parseISODate(selected)

  return (
    <SpaceScreen tab="calendar" addLabel="Thêm sự kiện" onAdd={() => create()} wide>
      <div className="flex items-center justify-between gap-2">
        <h2 className="t-title" aria-live="polite">
          Tháng {month.getMonth() + 1}, {month.getFullYear()}
          <span className="sr-only">
            , tuần {dayMonth(dates[0])} đến {dayMonth(dates[6])}
          </span>
        </h2>
        <div className="-mr-3 flex items-center">
          {selected !== today && (
            <Button variant="secondary" small className="message-in mr-1 !px-3.5" onClick={() => setSelected(today)}>
              Hôm nay
            </Button>
          )}
          <IconButton label="Tuần trước" onClick={() => shift(-7)}>
            <ChevronLeft size={20} />
          </IconButton>
          <IconButton label="Tuần sau" onClick={() => shift(7)}>
            <ChevronRight size={20} />
          </IconButton>
        </div>
      </div>

      {!grid && <WeekStrip dates={dates} events={week} selected={selected} onSelect={setSelected} onShift={shift} />}

      {clash && (
        <button type="button" onClick={() => edit(clash.other, clash.date)} className="t-small flex min-h-11 items-start gap-2 rounded-ctl bg-warning-soft px-4 py-3 text-left text-warning">
          <CircleAlert size={18} className="mt-px shrink-0" aria-hidden="true" />
          <span>
            {WEEKDAYS[parseISODate(clash.date).getDay()]}: “{clash.event.title}” trùng giờ với “{clash.other.title}”. Chạm để đổi giờ.
          </span>
        </button>
      )}

      {grid ? (
        <>
          <div className="rounded-card border border-border-default bg-bg-surface">
            <div className="sticky top-[calc(var(--safe-top)+60px)] z-[6] flex rounded-t-card border-b border-grid-line/60 bg-bg-surface">
              <div className="w-14 shrink-0" />
              {dates.map((date) => (
                <div key={date} aria-current={date === today ? 'date' : undefined} className="min-w-0 flex-1 py-2.5 text-center">
                  <span className={cn('t-caption block', date === today ? 'text-accent' : 'text-text-secondary')}>{WEEKDAYS_SHORT[parseISODate(date).getDay()]}</span>
                  <span className={cn('t-title mt-0.5 inline-flex size-9 items-center justify-center rounded-full tabular-nums', date === today && 'bg-text-primary text-bg-default')}>{Number(date.slice(8))}</span>
                </div>
              ))}
            </div>
            <div className="flex overflow-hidden rounded-b-card">
              <div className="w-14 shrink-0" aria-hidden="true">
                {Array.from({ length: to - from }, (_, index) => (
                  <div key={index} className="t-caption relative text-right font-normal tabular-nums text-text-secondary" style={{ height: HOUR_HEIGHT }}>
                    {index > 0 && <span className="absolute -top-2 right-2">{String(from + index).padStart(2, '0')}:00</span>}
                  </div>
                ))}
              </div>
              {dates.map((date) => (
                <DayColumn key={date} date={date} events={week} from={from} hours={to - from} minutes={minutes} highlightId={highlightId} onOpen={(event) => open(event, date)} />
              ))}
            </div>
          </div>
          {week.length === 0 && <p className="t-body text-center text-text-secondary">Tuần này chưa có lịch nào. Bấm “+” để thêm, hoặc nhờ MIRA xếp lịch.</p>}
        </>
      ) : (
        <>
          <DayAgenda key={selected} date={selected} events={week} minutes={minutes} highlightId={highlightId} onOpen={open} onAdd={create} />
          <RestOfWeek dates={dates.filter((date) => date > selected)} events={week} highlightId={highlightId} onOpen={open} />
        </>
      )}

      {form && <EventSheet initial={form} onClose={() => setForm(null)} />}
    </SpaceScreen>
  )
}
