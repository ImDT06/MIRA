import { useMemo } from 'react'
import { addDays, parseISODate } from '../lib/utils'
import type { CalendarEvent, Priority, Task, UserData } from './types'
import { useData } from './useApp'

export const occursOn = (event: CalendarEvent, iso: string) =>
  event.weekday === parseISODate(iso).getDay() && (event.recurring || !event.date || event.date === iso)

export const PRIORITY_RANK: Record<Priority, number> = { Cao: 0, Vừa: 1, Thấp: 2 }

export const isOpenTask = (task: Task) => task.status === 'Cần làm' || task.status === 'Đang làm'

export const isSlow = (data: UserData) => data.slowDate === addDays(0)

// Quyền Calendar bị thu hồi thì MIRA không còn đọc được sự kiện của Google.
export const visibleEvents = (data: Pick<UserData, 'events' | 'connections'>) =>
  data.connections.calendar ? data.events : data.events.filter((event) => event.source !== 'google')

export const useEvents = () => {
  const events = useData((data) => data.events)
  const connections = useData((data) => data.connections)
  return useMemo(() => visibleEvents({ events, connections }), [events, connections])
}
