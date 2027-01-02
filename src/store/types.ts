export type Priority = 'Cao' | 'Vừa' | 'Thấp'
export type TaskStatus = 'Cần làm' | 'Đang làm' | 'Đã xong' | 'Đã hủy'
export type Mood = 'Vui' | 'Bình thường' | 'Căng thẳng' | 'Mệt'
export type Permission = 'calendar' | 'gmail'

// Một bước nhỏ bên trong một việc.
export interface Step {
  id: string
  title: string
  done: boolean
}

// Địa chỉ của một mục trong app, ví dụ “task:ab12”. Hai mục nối với nhau thì mở được từ cả hai phía.
export type RefKind = 'task' | 'event' | 'note' | 'goal' | 'habit' | 'memory' | 'chat'
export type Ref = `${RefKind}:${string}`

export interface Task {
  id: string
  title: string
  // Rỗng nghĩa là không hạn.
  due: string
  // Giờ hạn, có thể để trống.
  time?: string
  priority: Priority
  status: TaskStatus
  source?: 'mira' | 'user'
  steps?: Step[]
}

export interface Memory {
  id: string
  content: string
  purpose?: string
  source: string
  createdAt: string
  updatedAt: string
  status: 'pending' | 'active'
}

export interface CalendarEvent {
  id: string
  title: string
  weekday: number
  // Ngày của sự kiện một lần, hoặc ngày bắt đầu của sự kiện lặp.
  date?: string
  start: string
  end: string
  source: 'google' | 'mira' | 'user'
  recurring: boolean
}

export interface Note {
  id: string
  title: string
  body: string
  createdAt: string
  source: 'mira' | 'user'
}

export interface Goal {
  id: string
  title: string
  progress: number
  status: 'Chưa bắt đầu' | 'Đang thực hiện' | 'Hoàn thành' | 'Tạm dừng'
}

export interface Habit {
  id: string
  title: string
  doneDates: string[]
}

export interface Slot {
  id: string
  weekday: number
  start: string
  end: string
}

export interface MemoryCard {
  kind: 'memory'
  memoryId: string
  content: string
  purpose: string
  state: 'proposed' | 'editing' | 'saved' | 'dismissed' | 'deleted'
}

export interface ScheduleCard {
  kind: 'schedule'
  title: string
  slots: Slot[]
  alternatives: Slot[]
  // Có ngày nghĩa là sự kiện một lần; không có thì lặp hằng tuần.
  date?: string
  state: 'draft' | 'done' | 'rejected'
  // Ghi vào Google Calendar khi đã kết nối, ngược lại lưu trong MIRA.
  onGoogle?: boolean
  goalId?: string
}

export interface RescheduleItem {
  taskId: string
  title: string
  from: string
  to: string
}

export interface RescheduleCard {
  kind: 'reschedule'
  items: RescheduleItem[]
  keep?: string
  state: 'draft' | 'rejected' | 'done'
}

export interface NoteCard {
  kind: 'note'
  title: string
  body: string
  state: 'draft' | 'done' | 'rejected'
  noteId?: string
  about?: Ref
}

export interface EmailCard {
  kind: 'email'
  to: string
  subject: string
  body: string
  toError?: string
  state: 'draft' | 'cancelled' | 'sent' | 'failed' | 'discarded'
  sentAt?: string
}

export type PlanId = 'slides' | 'scholarship' | 'group-mail' | 'report' | 'quiz'

// Chưa có jobId là lời đề nghị, có rồi thì thẻ hiện tiến độ của việc đó.
export interface JobCard {
  kind: 'job'
  planId: PlanId
  jobId?: string
  dismissed?: boolean
}

// Thẻ tạo việc từ câu nói như “nhắc mình nộp báo cáo lúc 5 giờ chiều”.
export interface TaskCard {
  kind: 'task'
  title: string
  due: string
  time?: string
  priority: Priority
  state: 'draft' | 'done' | 'rejected'
  taskId?: string
}

export type Collection = 'tasks' | 'notes' | 'goals' | 'habits' | 'events'

// Thao tác MIRA chuẩn bị sẵn từ một câu nhắn, chỉ chạy khi người dùng đồng ý.
export type AgentOp =
  | { type: 'remove'; collection: Collection; id: string }
  | { type: 'forget'; id: string }
  | { type: 'retime'; id: string; due: string; time: string }
  | { type: 'add-goal' | 'add-habit'; title: string }

export interface ConfirmCard {
  kind: 'confirm'
  title: string
  description: string
  op: AgentOp
  state: 'draft' | 'done' | 'rejected'
}

// Một phần của kế hoạch: bước trong việc, việc mới, hoặc buổi làm trong lịch.
export interface PlanItem {
  id: string
  kind: 'step' | 'task' | 'event'
  title: string
  date?: string
  start?: string
  end?: string
  // Mục mà phần này phục vụ, khi kế hoạch gồm nhiều việc.
  for?: Ref
  // Người dùng bỏ chọn.
  off?: boolean
}

// Gói việc MIRA lập sau khi đọc dữ liệu. Duyệt một lần, hoàn tác một lần.
export interface PlanCard {
  kind: 'plan'
  title: string
  about?: Ref
  // Có tên nghĩa là tạo luôn một việc mới với các bước này.
  create?: string
  // Những gì MIRA đã xem, mở ra kiểm tra được.
  sources: Array<{ text: string; to: string }>
  items: PlanItem[]
  // replaced: đã có bản sửa mới hơn ở câu trả lời sau.
  state: 'draft' | 'done' | 'rejected' | 'replaced'
}

// Lời nhắc người dùng dặn bằng lời. Tới giờ thì MIRA gọi.
export interface Reminder {
  id: string
  title: string
  // Thời điểm nhắc và thời điểm đặt (hoặc dời gần nhất), dạng ISO.
  at: string
  setAt: string
  state: 'waiting' | 'ringing' | 'done' | 'cancelled'
  // Nhắc cho một việc có giờ hẹn.
  taskId?: string
  // Tin nhắn MIRA gửi khi tới giờ.
  callId?: string
}

// Trạng thái đọc từ chính lời nhắc nên thẻ ở đâu cũng khớp.
export interface ReminderCard {
  kind: 'reminder'
  reminderId: string
  // Lần đầu dặn nhắc thì nói thêm khi nào MIRA gọi được.
  first?: boolean
}

export type Card = MemoryCard | ScheduleCard | RescheduleCard | NoteCard | EmailCard | JobCard | TaskCard | ConfirmCard | PlanCard | ReminderCard

// Việc MIRA làm ở nền. Kết quả là một tin nhắn có thẻ chờ xác nhận.
export interface Job {
  id: string
  planId: PlanId
  title: string
  steps: string[]
  // Số bước đã xong.
  step: number
  status: 'running' | 'stopped' | 'failed' | 'ready'
  createdAt: string
  updatedAt: string
  conversationId: string
  resultId?: string
  // Mục đã giao việc này, để kết quả nối lại đúng chỗ.
  about?: Ref
}

export interface ChatContext {
  awaiting?: 'ielts-detail' | 'email-detail' | 'event-time'
  eventDraft?: { title: string; date?: string }
  emailDraft?: { to?: string; idea?: string }
  emailMessageId?: string
}

export interface Attachment {
  id: string
  name: string
  size: number
  kind: 'image' | 'file'
  thumbnail?: string
}

export interface Message {
  id: string
  role: 'user' | 'mira'
  text: string
  attachments?: Attachment[]
  status: 'streaming' | 'done' | 'stopped' | 'error'
  tool?: { running: string; done: string; finished: boolean }
  card?: Card
  usedMemoryIds?: string[]
  feedback?: 'up' | 'down'
  // Chỉ có ở tin MIRA chủ động gửi: thời điểm và lý do nhắn.
  at?: string
  reason?: string
  ctxBefore?: ChatContext
  // Câu trả lời nhanh gợi ý dưới tin mới nhất.
  replies?: string[]
  // MIRA đã làm một việc ở tin này, nên không tạo lại để tránh làm hai lần.
  acted?: boolean
  // Ngày nhắn, để Trang chủ chỉ hiện phần của hôm nay trong cuộc trò chuyện chính.
  day?: string
}

export interface Conversation {
  id: string
  title: string
  updatedAt: string
  temporary: boolean
  unread?: boolean
  messages: Message[]
  ctx: ChatContext
}

export type UndoData =
  | { kind: 'events'; ids: string[] }
  | { kind: 'tasks'; items: Array<{ taskId: string; from: string }> }
  | { kind: 'note'; noteId: string }
  | { kind: 'newTask'; taskId: string }
  // Ba cách hoàn tác chung cho các thao tác làm bằng lời: trả lại mục đã xóa, bỏ mục đã thêm, đặt lại giá trị cũ.
  | { kind: 'restore'; collection: Collection; item: { id: string } }
  | { kind: 'drop'; collection: Collection; id: string }
  | { kind: 'reminder'; id: string; from?: Reminder } | { kind: 'plan'; tasks: string[]; events: string[]; steps?: { taskId: string; from?: Step[] } }
  | { kind: 'patch'; collection: Collection; id: string; from: Record<string, unknown> }

export interface Activity {
  id: string
  at: string
  text: string
  permission: string
  // Đủ dữ liệu để hoàn tác lâu dài, kể cả khi cuộc trò chuyện gốc đã bị xóa.
  undo?: UndoData
  // Thẻ hoặc lần chạy đã sinh ra hành động, để trạng thái ở đó đổi theo khi hoàn tác.
  origin?: { conversationId: string; messageId: string } | { workflowId: WorkflowId; runId: string }
  undone?: boolean
  irreversible?: boolean
}

export type WorkflowId = 'morning' | 'evening' | 'weekly'
export type WorkflowContent = 'Lịch' | 'Việc' | 'Nhắc nhở'

export interface WorkflowRun {
  id: string
  at: string
  trigger: 'Theo lịch' | 'Chạy ngay'
  status: 'Thành công' | 'Lỗi'
  summary: string
  // Workflow không tự đổi dữ liệu; thay đổi gợi ý phải chờ người dùng xác nhận.
  proposal?: { items: RescheduleItem[]; state: 'pending' | 'done' | 'rejected' }
}

export interface Workflow {
  id: WorkflowId
  title: string
  description: string
  enabled: boolean
  time: string
  days: number[]
  contents: WorkflowContent[]
  runs: WorkflowRun[]
}

export interface AppNotification {
  id: string
  at: string
  kind: 'workflow' | 'memory' | 'permission' | 'error' | 'message' | 'job' | 'reminder'
  title: string
  body: string
  to: string
  read: boolean
}

export type Personality = 'Vui vẻ' | 'Nhẹ nhàng' | 'Thẳng thắn'

export type Proactive = 'Tắt' | 'Chỉ việc gấp' | 'Đầy đủ'

export interface Settings {
  personality: Personality
  notifications: boolean
  // Mức MIRA được chủ động nhắn trước, và khoảng giờ không nhắn.
  proactive: Proactive
  quietFrom: string
  quietTo: string
  language: string
  timezone: string
}

export interface UserData {
  memories: Memory[]
  tasks: Task[]
  events: CalendarEvent[]
  notes: Note[]
  goals: Goal[]
  habits: Habit[]
  conversations: Conversation[]
  activeConversationId: string | null
  connections: { google: boolean; calendar: boolean; gmail: boolean }
  memoryEnabled: boolean
  // Ngày đang bật chế độ “chậm lại”; sang ngày mới tự hết hiệu lực.
  slowDate: string | null
  // mood rỗng nghĩa là hôm nay đã bấm Bỏ qua.
  checkin: { date: string; mood: Mood | null } | null
  activity: Activity[]
  workflows: Workflow[]
  jobs: Job[]
  // Lần MIRA nhắn trước gần nhất và những chuyện đã nhắn hôm nay.
  nudges: { lastAt: string | null; sent: string[] }
  notifications: AppNotification[]
  links: Array<[Ref, Ref]>
  reminders: Reminder[]
  settings: Settings
}

export interface Account {
  name: string
  email: string
  password: string
  interests: string
  // Đã xem sheet Chào mừng (S05) hay chưa.
  welcomed: boolean
  data: UserData
}

export type ThemePref = 'light' | 'dark' | 'system'
