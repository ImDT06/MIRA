import { uid } from '../../lib/utils'
import type { Card, Job, PlanId, UserData } from '../../store/types'

interface PlanResult {
  text: string
  card: Card
  usedMemoryIds?: string[]
}

interface Plan {
  id: PlanId
  title: string
  // Câu người dùng nói để giao việc này trong Trò chuyện.
  match: RegExp
  // Các bước hiện ra trong lúc MIRA làm, dựa trên dữ liệu đang có.
  steps: (data: UserData) => string[]
  // Kết quả luôn là một thẻ chờ xác nhận, MIRA không tự lưu hay tự gửi.
  result: (data: UserData) => PlanResult
}

const findNote = (data: UserData, pattern: RegExp) => data.notes.find((note) => pattern.test(note.title))

const readNote = (data: UserData, pattern: RegExp, fallback: string) => {
  const note = findNote(data, pattern)
  return note ? `Đọc ghi chú “${note.title}”` : fallback
}

const findMemory = (data: UserData, pattern: RegExp) =>
  data.memoryEnabled ? data.memories.find((memory) => memory.status === 'active' && pattern.test(memory.content)) : undefined

const GROUP_NOTE = /nhóm/i
const SCHOLARSHIP_NOTE = /học bổng/i

export const PLANS: Plan[] = [
  {
    id: 'slides',
    title: 'Dàn ý thuyết trình đồ án',
    match: /(chuẩn bị|soạn|làm|lên).*(thuyết trình|slide)/,
    steps: (data) => [readNote(data, GROUP_NOTE, 'Tìm ghi chú liên quan'), 'Chia nội dung thành các phần', 'Soạn câu hỏi có thể gặp'],
    result: (data) => {
      const worry = findMemory(data, /thuyết trình/i)
      const note = findNote(data, GROUP_NOTE)
      return {
        text: `Mình soạn xong dàn ý rồi.${worry ? ' Mình nhớ bạn hay lo trước buổi thuyết trình, nên có thêm phần tập trước.' : ''} Bạn xem thử, ổn thì xác nhận để mình lưu vào Ghi chú nhé.`,
        usedMemoryIds: worry && [worry.id],
        card: {
          kind: 'note',
          title: 'Dàn ý thuyết trình đồ án',
          body: [
            '1. Mở đầu (1 phút): vấn đề và lý do chọn đề tài',
            '2. Giải pháp (3 phút): ý tưởng chính và cách làm',
            '3. Demo (3 phút): một luồng quan trọng nhất',
            '4. Kết quả (2 phút): điều đã làm được, điều còn thiếu',
            '5. Hỏi đáp: vì sao chọn cách này, hạn chế, hướng tiếp theo',
            note && `\nTừ ghi chú “${note.title}”: ${note.body}`,
            worry && '\nTập trước: nói to phần mở đầu ba lần.',
          ]
            .filter(Boolean)
            .join('\n'),
          state: 'draft',
        },
      }
    },
  },
  {
    id: 'scholarship',
    title: 'Bản nháp bài luận học bổng',
    match: /(viết|soạn|làm|chuẩn bị).*học bổng/,
    steps: (data) => [readNote(data, SCHOLARSHIP_NOTE, 'Tìm ghi chú về học bổng'), data.memoryEnabled ? 'Xem lại điều bạn đã cho phép ghi nhớ' : 'Lên khung bài luận', 'Viết bản nháp đầu tiên'],
    result: (data) => {
      const internship = findMemory(data, /thực tập/i)
      const target = findMemory(data, /học bổng/i)
      return {
        text: 'Mình viết xong bản nháp đầu tiên. Những chỗ trong ngoặc vuông cần câu chuyện thật của bạn, mình không tự bịa ra.',
        usedMemoryIds: [internship, target].flatMap((memory) => (memory ? [memory.id] : [])),
        card: {
          kind: 'note',
          title: 'Nháp bài luận xin học bổng',
          body: [
            `Mở bài: Mình là sinh viên năm [số], ngành [tên ngành].${internship ? ` ${internship.content}.` : ''}`,
            'Thân bài 1: Một khó khăn mình đã vượt qua: [kể ngắn gọn].',
            'Thân bài 2: Điều mình học được và đã áp dụng: [ví dụ].',
            `Mục tiêu: ${target ? `${target.content}.` : '[bạn muốn học gì tiếp theo]'}`,
            'Kết bài: Học bổng giúp mình [điều cụ thể].',
          ].join('\n\n'),
          state: 'draft',
        },
      }
    },
  },
  {
    id: 'group-mail',
    title: 'Email nhắc nhóm đồ án',
    match: /nhắc.*nhóm/,
    steps: (data) => [readNote(data, GROUP_NOTE, 'Tìm phân công của nhóm'), 'Kiểm tra hạn nộp', 'Soạn email nhắc nhẹ nhàng'],
    result: (data) => {
      const note = findNote(data, GROUP_NOTE)
      return {
        text: 'Mình soạn xong email nhắc nhóm, chưa gửi đi đâu cả. Bạn kiểm tra người nhận và nội dung rồi bấm Gửi nhé.',
        card: {
          kind: 'email',
          to: 'nhom.doan@truong.edu.vn',
          subject: 'Nhắc nhẹ phần việc của nhóm đồ án',
          body: `Chào cả nhóm,\n\nMình nhắc lại phần việc của nhóm nhé.${note ? `\n${note.body}` : ' Mọi người gửi phần của mình trước hạn giúp mình.'}\n\nAi đang vướng thì nhắn mình sớm để cả nhóm cùng gỡ.\n\nCảm ơn mọi người.`,
          state: 'draft',
        },
      }
    },
  },
]

export const getPlan = (id: PlanId) => PLANS.find((plan) => plan.id === id)!

export const createJob = (planId: PlanId, conversationId: string, data: UserData): Job => {
  const plan = getPlan(planId)
  const at = new Date().toISOString()
  return { id: uid(), planId, title: plan.title, steps: plan.steps(data), step: 0, status: 'running', createdAt: at, updatedAt: at, conversationId }
}
