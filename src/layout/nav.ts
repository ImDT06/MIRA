import { Bookmark, House, LayoutGrid, MessageCircle, User, type LucideIcon } from 'lucide-react'

// Năm mục cấp cao theo kiến trúc thông tin ở D3 mục 9.
export const NAV: Array<{ to: string; label: string; icon: LucideIcon; match: (path: string) => boolean }> = [
  { to: '/', label: 'Trang chủ', icon: House, match: (path) => path === '/' || path === '/notifications' },
  { to: '/chat', label: 'Trò chuyện', icon: MessageCircle, match: (path) => path.startsWith('/chat') },
  { to: '/space', label: 'Không gian', icon: LayoutGrid, match: (path) => path.startsWith('/space') },
  { to: '/memory', label: 'Trí nhớ', icon: Bookmark, match: (path) => path.startsWith('/memory') },
  { to: '/me', label: 'Tôi', icon: User, match: (path) => path.startsWith('/me') && !path.startsWith('/memory') },
]

// Thanh tab chỉ hiện ở các màn tab gốc, ẩn ở màn con (D2.1.2 mục 1).
export const hasTabBar = (path: string) => path === '/' || path === '/me' || /^\/(chat|space|memory)/.test(path)
