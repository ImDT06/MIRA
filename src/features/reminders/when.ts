import { addDays, parseISODate, toISODate } from '../../lib/utils'
import { cut, DAY_PHRASE, parseDay, parseTimes, TIME_PHRASE } from '../agent/language'

// Hiểu “tí nữa”, “nửa tiếng nữa”, “9h tối nay” thành một mốc giờ cụ thể.

const NUMBERS: Record<string, number> = { mot: 1, hai: 2, ba: 3, bon: 4, nam: 5, muoi: 10, 'muoi lam': 15, 'hai muoi': 20, 'ba muoi': 30, 'bon muoi lam': 45, nua: 0.5 }
const AMOUNT = '(\\d+|bon muoi lam|ba muoi|hai muoi|muoi lam|muoi|mot|hai|ba|bon|nam|nua)\\s*(giay|phut|p|tieng|gio|h)( ruoi)?'
const SPAN = new RegExp(`\\b(?:khoang |tam |sau |trong )?(?<!\\d)${AMOUNT}\\s+nua\\b|\\bsau (?:khoang )?${AMOUNT}\\b`)
// Chỉ dùng khi đang sửa giờ nhắc, vì “chạy bộ 30 phút” là thời lượng chứ không phải lúc nhắc.
const BARE = new RegExp(`^${AMOUNT}$`)
const SOON = /(?<!cong )\b(?:(?:mot|1) )?(?:ti|lat|chut|xiu)(?: nua| xiu)?\b/
const PART = /\b(trua|chieu|toi|dem) nay\b/
const PART_HOUR: Record<string, number> = { trua: 12, chieu: 16, toi: 20, dem: 22 }
const FILLER = /\b(nhe|nha|nhen|di|thoi|dum|giup|gium|cho|voi|lai|doi|sang|thanh|vao|luc|khoang|nhac|hen|minh|t|cai|a|ok|u|nua)\b/

export const SOON_MINUTES = 30

export interface When {
  at: Date
  // MIRA đoán vì người dùng nói áng chừng, nên phải nói lại mốc đã chọn.
  guess?: boolean
  // Giờ vừa nói đã qua nên chuyển sang ngày mai.
  rolled?: boolean
  // Ngày được nói rõ và không phải hôm nay.
  later?: boolean
}

const spanMs = (match: RegExpExecArray) => {
  const [amount, unit, half] = match[1] ? match.slice(1, 4) : match.slice(4, 7)
  const value = (NUMBERS[amount] ?? Number(amount)) + (half ? 0.5 : 0)
  return value * (unit === 'giay' ? 1_000 : unit === 'phut' || unit === 'p' ? 60_000 : 3_600_000)
}

const atClock = (day: string, clock: string) => {
  const [hour, minute] = clock.split(':').map(Number)
  const date = parseISODate(day)
  date.setHours(hour, minute, 0, 0)
  return date
}

export function parseWhen(folded: string, { editing = false, clock }: { editing?: boolean; clock?: string } = {}): When | null {
  const now = Date.now()
  const span = SPAN.exec(folded) ?? (editing ? BARE.exec(folded.replace(new RegExp(FILLER.source, 'g'), ' ').trim().replace(/\s+/g, ' ')) : null)
  if (span) return { at: new Date(now + spanMs(span)) }
  const day = parseDay(folded)
  const later = Boolean(day && day !== addDays(0))
  const [time] = parseTimes(folded)
  if (time) {
    const at = atClock(day ?? addDays(0), time)
    if (at.getTime() > now) return { at, later }
    // “9h” nói lúc 8 giờ tối nghĩa là 21:00.
    const evening = new Date(at.getTime() + 12 * 3_600_000)
    if (at.getHours() < 12 && !/\bsang\b/.test(folded) && evening.getTime() > now && toISODate(evening) === addDays(0)) return { at: evening }
    return { at: atClock(addDays(1), time), rolled: true }
  }
  const part = PART.exec(folded)
  if (part) {
    const at = atClock(addDays(0), `${PART_HOUR[part[1]]}:00`)
    return { at: at.getTime() > now ? at : new Date(now + 3_600_000), guess: true }
  }
  if (SOON.test(folded)) return { at: new Date(now + SOON_MINUTES * 60_000), guess: true }
  if (later && day) return { at: atClock(day, clock && clock >= '06:00' ? clock : '09:00'), guess: !clock, later }
  return null
}

const PHRASES = [SPAN, PART, TIME_PHRASE, DAY_PHRASE, SOON]

export const withoutWhen = (text: string) => cut(text, ...PHRASES)

// Cả câu chỉ nói về lúc nào, không có nội dung mới: “10 phút nữa thôi”, “tối nay đi”.
export const isOnlyWhen = (text: string) => !cut(text, ...PHRASES, new RegExp(AMOUNT), FILLER)

const pad = (value: number) => String(value).padStart(2, '0')
export const clockOf = (at: string | Date) => {
  const date = new Date(at)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export const leftLabel = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  if (seconds < 60) return `${seconds} giây`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} phút`
  const hours = Math.floor(minutes / 60)
  if (hours >= 24) return `${Math.round(hours / 24)} ngày`
  return minutes % 60 ? `${hours} giờ ${minutes % 60} phút` : `${hours} giờ`
}

// Còn vài tiếng nữa mà qua nửa đêm thì không gọi là “ngày mai”.
export const dayOf = (at: string | Date) => {
  if (new Date(at).getTime() - Date.now() < 6 * 3_600_000) return ''
  const day = toISODate(new Date(at))
  return day === addDays(0) ? '' : day === addDays(1) ? 'ngày mai' : `${pad(new Date(at).getDate())}/${pad(new Date(at).getMonth() + 1)}`
}
