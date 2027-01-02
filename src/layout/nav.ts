import { Database, House, LayoutGrid, MessageCircle, User, type LucideIcon } from 'lucide-react'

// Năm mục cấp cao theo kiến trúc thông tin ở D3 mục 9, đúng thứ tự trong slide D3.
// Thanh tab chỉ hiện icon; label vẫn giữ để làm aria-label và tooltip.
export const NAV: Array<{ to: string; label: string; icon: LucideIcon; match: (path: string) => boolean }> = [
  { to: '/', label: 'Trang chủ', icon: House, match: (path) => path === '/' || path === '/notifications' },
  { to: '/chat', label: 'Trò chuyện', icon: MessageCircle, match: (path) => path.startsWith('/chat') },
  { to: '/memory', label: 'Trí nhớ', icon: Database, match: (path) => path.startsWith('/memory') },
  { to: '/space', label: 'Không gian', icon: LayoutGrid, match: (path) => path.startsWith('/space') },
  { to: '/me', label: 'Tôi', icon: User, match: (path) => path.startsWith('/me') && !path.startsWith('/memory') },
]

// Thanh tab chỉ hiện ở các màn tab gốc, ẩn ở màn con như khung trò chuyện (D2.1.2 mục 1, mockup S07).
export const hasTabBar = (path: string) => path !== '/chat/thread' && (path === '/' || path === '/me' || /^\/(chat|space|memory)/.test(path))
