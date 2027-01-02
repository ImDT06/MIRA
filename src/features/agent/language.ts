import { addDays, parseISODate, shiftISODate, toISODate, weekDates } from '../../lib/utils'

// Bỏ dấu để người dùng gõ có dấu hay không dấu đều được. Mỗi ký tự vẫn chiếm một chỗ,
// nên vị trí tìm thấy trên chuỗi đã bỏ dấu dùng được cho chuỗi gốc (xem cut).
export const fold = (value: string) =>
  value
    .normalize('NFC')
    .split('')
    .map((char) => (/đ/i.test(char) ? 'd' : (char.normalize('NFD')[0] ?? char).toLowerCase()))
    .join('')

// Cắt khỏi chuỗi gốc những đoạn khớp với mẫu không dấu.
export const cut = (original: string, ...patterns: RegExp[]) => {
  let text = original.normalize('NFC')
  for (const pattern of patterns) {
    const ranges = [...fold(text).matchAll(new RegExp(pattern.source, 'g'))]
    for (const match of ranges.reverse()) text = `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`
    text = text.trim()
  }
  return text.replace(/\s{2,}/g, ' ').replace(/^[\s,.:;“”"]+|[\s,.:;?!“”"]+$/g, '')
}

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const TIME = /(?<![\d/])(\d{1,2})\s*(?:gio(?![a-z])|h(?![a-z])|:(?=\d))\s*(?:(\d{2})(?!\d)|(ruoi)\b)?(?:\s*(sang|trua|chieu|toi|dem)\b(?! (?:nay|mai)))?/
const DAY_PARTS = '(?:sang |trua |chieu |toi |dem )?'
const DAY = new RegExp(
  `\\b${DAY_PARTS}(?:hom nay|ngay mai|ngay kia|ngay mot|mai|nay|(?:thu (?:hai|ba|tu|nam|sau|bay|[2-7])|t[2-7]|chu nhat|cn)(?: tuan (?:nay|sau|toi))?)\\b|(?<!\\d)\\d{1,2}/\\d{1,2}(?!\\d)`,
)

export const TIME_PHRASE = new RegExp(`(?:\\b(?:vao|luc|den|toi|tu|truoc)\\s+)*${TIME.source}`)
export const DAY_PHRASE = new RegExp(`(?:\\b(?:vao|sang|den|trong|ngay)\\s+)*(?:${DAY.source})`)

const clock = (hour: number, minute: number) => (hour > 23 || minute > 59 ? undefined : `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`)

// Đọc mọi mốc giờ kiểu nói thường: “5 giờ chiều”, “17h30”, “9 rưỡi”, “từ 9h đến 10h”.
export function parseTimes(folded: string): string[] {
  const part = /\b(sang|trua|chieu|toi|dem) (?:nay|mai|thu|t[2-7]|chu nhat|hom nay|ngay)/.exec(folded)?.[1]
  return [...folded.matchAll(new RegExp(TIME.source, 'g'))].flatMap((match) => {
    let hour = Number(match[1])
    const when = match[4] ?? part
    if ((when === 'chieu' || when === 'toi' || when === 'dem') && hour < 12) hour += 12
    if (when === 'trua' && hour < 4) hour += 12
    return clock(hour, match[3] ? 30 : Number(match[2] ?? 0)) ?? []
  })
}

const WEEKDAY: Record<string, number> = { hai: 1, ba: 2, tu: 3, nam: 4, sau: 5, bay: 6, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6 }

// Trả về ngày ISO, hoặc undefined khi câu không nói ngày nào.
export function parseDay(folded: string): string | undefined {
  const today = addDays(0)
  const date = /(?<!\d)(\d{1,2})\/(\d{1,2})(?!\d)/.exec(folded)
  if (date) {
    const [day, month] = [Number(date[1]), Number(date[2])]
    const year = new Date().getFullYear()
    const exact = new Date(year, month - 1, day)
    if (month < 1 || month > 12 || exact.getDate() !== day) return undefined
    return toISODate(exact) < today ? toISODate(new Date(year + 1, month - 1, day)) : toISODate(exact)
  }
  if (/\bngay (kia|mot)\b/.test(folded)) return addDays(2)
  const weekday = /\b(?:thu (hai|ba|tu|nam|sau|bay|[2-7])|t([2-7])|(chu nhat|cn))\b( tuan (?:sau|toi))?/.exec(folded)
  if (weekday) {
    const target = weekday[3] ? 0 : WEEKDAY[weekday[1] ?? weekday[2]]
    if (weekday[4]) return weekDates(shiftISODate(today, 7))[(target + 6) % 7]
    return addDays((target - parseISODate(today).getDay() + 7) % 7)
  }
  if (/\bmai\b/.test(folded)) return addDays(1)
  if (/\bnay\b/.test(folded)) return today
  return undefined
}

const STOP = new Set('viec task cai cua minh toi em roi da la va cho di nhe nha giup gium ghi chu muc tieu thoi quen ky uc su kien lich nay do kia'.split(' '))
const words = (text: string) => fold(text).split(/[^a-z0-9]+/).filter(Boolean)

export interface Found<T> {
  item: T
  score: number
}

// Tìm mục có tên gần nhất với lời người dùng. Điểm là tỉ lệ từ khớp, 1 nghĩa là khớp hết.
export function find<T extends { title: string }>(items: T[], query: string): Found<T>[] {
  const all = words(query)
  const meaningful = all.filter((word) => !STOP.has(word))
  const tokens = meaningful.length ? meaningful : all
  if (!tokens.length) return []
  const exact = all.join(' ')
  return items
    .map((item) => {
      const title = words(item.title)
      const hit = tokens.filter((token) => title.includes(token)).length / tokens.length
      return { item, score: title.join(' ') === exact ? 2 : hit }
    })
    .filter(({ score }) => score >= 0.5)
    .sort((a, b) => b.score - a.score)
}

// Chỉ coi là chắc chắn khi khớp hết và không có mục thứ hai cũng khớp như vậy.
export const certain = <T,>(found: Found<T>[]): T | undefined => (found[0]?.score >= 1 && (found.length === 1 || found[1].score < found[0].score) ? found[0].item : undefined)
