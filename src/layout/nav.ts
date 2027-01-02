import type { NavIconName } from './NavIcon'

// Thanh đáy chỉ giữ ba nơi hay mở nhất. Live là cách nói chuyện chứ không phải một nơi, nên nằm cạnh ô nhắn. Những thứ ít dùng hơn (ghi chú, mục tiêu, trí nhớ,
// tự động hóa, các cuộc trò chuyện) nằm trong ngăn kéo bên trái. D3 mục 9 có năm mục cấp cao, xem README.
export const NAV: Array<{ to: string; label: string; icon: NavIconName }> = [
  { to: '/', label: 'Trò chuyện', icon: 'chat' },
  { to: '/space/tasks', label: 'Việc', icon: 'tasks' },
  { to: '/space/calendar', label: 'Lịch', icon: 'calendar' },
]

export const hasNavBar = (path: string) => NAV.some(({ to }) => to === path)
