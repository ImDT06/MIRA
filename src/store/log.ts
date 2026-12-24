import { uid } from '../lib/utils'
import type { Activity, AppNotification, UserData } from './types'

// Nhật ký hành động (S25) chỉ ghi việc MIRA làm, không ghi thao tác người dùng tự làm.
export const logActivity = (data: UserData, entry: Omit<Activity, 'id' | 'at'>) => {
  const id = uid()
  data.activity.unshift({ ...entry, id, at: new Date().toISOString() })
  return id
}

// Tắt thông báo trong Cài đặt thì không tạo thông báo mới; lịch sử chạy vẫn được lưu.
export const notify = (data: UserData, input: Pick<AppNotification, 'kind' | 'title' | 'body' | 'to'>) => {
  if (data.settings.notifications) data.notifications.unshift({ ...input, id: uid(), at: new Date().toISOString(), read: false })
}
