import { getData } from '../../store/useApp'
import { fold } from './language'

const PLACES: Array<[RegExp, 'tasks' | 'events' | 'notes' | 'goals']> = [
  [/^\/space\/tasks\/(.+)$/, 'tasks'],
  [/^\/space\/calendar\/(.+)$/, 'events'],
  [/^\/space\/notes\/(.+)$/, 'notes'],
  [/^\/space\/goals\/(.+)$/, 'goals'],
]
const NOUN = { tasks: 'việc', events: 'sự kiện', notes: 'ghi chú', goals: 'mục tiêu' }

// Mục đang mở trên màn hình, nếu có.
export function itemHere(pathname: string) {
  for (const [pattern, kind] of PLACES) {
    const id = pattern.exec(pathname)?.[1]
    const item = id && (getData()[kind] as Array<{ id: string; title: string }>).find((entry) => entry.id === id)
    if (item) return { kind, title: item.title }
  }
  return null
}

// Đang mở một mục mà nhắn trống không như “xong”, “dời sang mai” thì hiểu là nói về chính mục đó.
export function withContext(text: string, pathname: string): string {
  const here = itemHere(pathname)
  if (!here) return text
  const { kind, title } = here
  const original = text.normalize('NFC').trim()
  const folded = fold(original).replace(/[.!]+$/, '')
  const self = '(?: (?:viec|cai|lich|buoi|ghi chu|muc tieu|thoi quen) nay)?'
  if (kind === 'tasks' && new RegExp(`^(?:da )?(?:xong|hoan thanh|lam xong)(?: roi)?${self}(?: roi)?$`).test(folded)) return `Xong ${title}`
  if (kind !== 'notes' && new RegExp(`^(?:giup minh )?(?:len ke hoach|lo)(?: cho)?${self}(?: giup minh| di| nhe)?$`).test(folded)) return kind === 'events' ? `Chuẩn bị cho ${title}` : `Lên kế hoạch cho ${title}`
  if (kind === 'tasks' && new RegExp(`^chia nho${self}(?: ra)?$`).test(folded)) return `Chia nhỏ ${title}`
  if ((kind === 'tasks' || kind === 'goals') && new RegExp(`^(?:tim|xep) gio(?: lam)?${self}$`).test(folded)) return `Tìm giờ làm ${title}`
  if (kind === 'events' && new RegExp(`^(?:giup minh )?chuan bi(?: cho)?${self}$`).test(folded)) return `Chuẩn bị cho ${title}`
  if (kind === 'notes' && new RegExp(`^tach${self}(?: thanh viec)?$`).test(folded)) return `Tách ghi chú ${title} thành việc`
  if ((kind === 'tasks' || kind === 'goals') && new RegExp(`^(?:tinh hinh|${self.slice(4, -2)} ?)?(?: ?(?:toi|den) dau roi)?$`).test(folded) && folded) return `Tình hình ${title}`
  const move = new RegExp(`^(?:doi|chuyen|hoan)${self} (?:sang|qua|den|toi|lai) `).exec(folded)
  if (kind === 'tasks' && move) return `Dời ${title} sang ${original.slice(move[0].length)}`
  if (new RegExp(`^(?:xoa|bo)${self}$`).test(folded)) return `Xóa ${NOUN[kind]} ${title}`
  const percent = /^(?:len |duoc |cap nhat )?(\d{1,3}) ?%$/.exec(folded)
  if (kind === 'goals' && percent) return `${title} ${percent[1]}%`
  return text
}
