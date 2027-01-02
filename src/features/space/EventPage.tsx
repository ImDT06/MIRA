import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { MetaLine } from '../../components/SourceTag'
import { IconButton } from '../../components/ui/Button'
import { Screen } from '../../layout/Screen'
import { useMinutes } from '../../lib/hooks'
import { addDays, dayMonth, toMinutes, uid } from '../../lib/utils'
import { isOpenTask, occursOn, useEvents } from '../../store/selectors'
import { updateData, useData } from '../../store/useApp'
import { MiraSays } from '../agent/MiraSays'
import { contextOf } from '../agent/planner'
import { addLink, dayLabel, nextDate } from '../links/links'
import { Related } from '../links/Related'
import { duration, EventSheet, SOURCE_LABEL } from './CalendarPage'
import { Gone } from './Gone'

// Chi tiết một lịch hẹn: còn bao lâu, chuẩn bị gì, ghi chú cho buổi đó.
export function EventPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const minutes = useMinutes()
  const event = useEvents().find((item) => item.id === id)
  const open = useData((data) => {
    const { tasks, notes } = contextOf(data, `event:${id}`)
    const left = tasks.filter(isOpenTask)
    return left.length ? `Trước buổi này bạn còn “${left[0].title}”${left.length > 1 ? ` và ${left.length - 1} việc nữa` : ''}.` : notes.length ? `Có ghi chú “${notes[0].title}” nên xem lại trước.` : 'Chưa chuẩn bị gì cho buổi này.'
  })
  const [editing, setEditing] = useState(false)
  if (!event) return <Gone title="Lịch" back="/space/calendar" />

  const asked = params.get('date')
  const date = asked && occursOn(event, asked) ? asked : nextDate(event)
  const today = addDays(0)
  const start = toMinutes(event.start)
  const end = toMinutes(event.end)
  const past = date < today || (date === today && end <= minutes)
  const status = past ? 'Đã qua' : date > today ? '' : start > minutes ? `Còn ${duration(start - minutes)}` : 'Đang diễn ra'

  const addNote = () => {
    const noteId = uid()
    updateData((data) => {
      data.notes.unshift({ id: noteId, title: `${event.title} ${dayMonth(date)}`, body: '', createdAt: today, source: 'user' })
      addLink(data, `event:${id}`, `note:${noteId}`)
    })
    navigate(`/space/notes/${noteId}?edit=1`)
  }

  return (
    <Screen
      title="Lịch"
      back={`/space/calendar?date=${date}`}
      actions={
        <IconButton label="Sửa sự kiện" onClick={() => setEditing(true)}>
          <Pencil size={20} />
        </IconButton>
      }
    >
      <div>
        <h2 className="t-h1 [overflow-wrap:anywhere]">{event.title}</h2>
        <p className="t-title mt-1 tabular-nums">
          {dayLabel(date)}, {event.start}–{event.end}
        </p>
        <MetaLine
          className="mt-0.5"
          parts={[
            Boolean(status) && { text: status, tone: past ? 'muted' : 'info' },
            { text: duration(end - start) },
            { text: SOURCE_LABEL[event.source], tone: event.source === 'mira' ? 'accent' : 'muted' },
            event.recurring && { text: 'Hằng tuần' },
          ]}
        />
      </div>

      <MiraSays
        text={past ? 'Buổi này đã qua. Ghi lại điều đáng nhớ thì mình tách thành việc giúp bạn.' : open}
        asks={[
          !past && { label: 'Chuẩn bị giúp mình', say: `Chuẩn bị cho ${event.title}` },
          { label: 'Ghi chú buổi này', run: addNote },
        ]}
      />

      <Related me={`event:${id}`} />

      {editing && (
        <EventSheet
          initial={{ id, title: event.title, date: event.date ?? date, start: event.start, end: event.end, recurring: event.recurring, source: event.source }}
          onClose={() => setEditing(false)}
          onRemoved={() => navigate('/space/calendar', { replace: true })}
        />
      )}
    </Screen>
  )
}
