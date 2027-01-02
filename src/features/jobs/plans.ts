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
  // Chủ đề của việc này, để trang chi tiết biết lúc nào mời giao cho MIRA.
  topic: RegExp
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
    topic: /thuyết trình|slide/i,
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
    topic: /học bổng/i,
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
    topic: /(mail|nhắn).*nhóm/i,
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
  {
    id: 'report',
    title: 'Bản nháp báo cáo thực tập',
    match: /^(viết|soạn|làm)( giúp mình)?( bản)?( nháp)? báo cáo/,
    topic: /báo cáo/i,
    steps: (data) => [readNote(data, /báo cáo/i, 'Lên khung báo cáo'), data.memoryEnabled ? 'Xem lại điều bạn đã cho phép ghi nhớ' : 'Chia nội dung thành các phần', 'Viết bản nháp đầu tiên'],
    result: (data) => {
      const note = findNote(data, /báo cáo/i)
      const internship = findMemory(data, /thực tập/i)
      return {
        text: 'Mình viết xong khung nháp báo cáo. Chỗ trong ngoặc vuông cần số liệu thật của bạn, mình không tự bịa ra.',
        usedMemoryIds: internship && [internship.id],
        card: {
          kind: 'note',
          title: 'Nháp báo cáo thực tập',
          body: [
            `1. Giới thiệu: ${internship ? `${internship.content}` : 'Vị trí thực tập: [vị trí]'} tại [tên công ty], từ [ngày] đến [ngày].`,
            '2. Công việc đã làm: tuần 1 đến 2 [việc chính], tuần 3 đến 6 [việc chính], kết quả [số liệu].',
            '3. Điều học được: về chuyên môn [kỹ năng], về làm việc nhóm [ví dụ].',
            '4. Khó khăn và cách xử lý: [một tình huống cụ thể].',
            '5. Kết luận và đề xuất: [điều muốn góp ý cho công ty hoặc khoa].',
            note && `\nBám theo ghi chú “${note.title}”:\n${note.body}`,
          ]
            .filter(Boolean)
            .join('\n\n'),
          state: 'draft',
        },
      }
    },
  },
  {
    id: 'quiz',
    title: 'Câu hỏi ôn từ vựng',
    match: /^(soạn|làm|tạo)( giúp mình)?( bộ)? câu hỏi.*từ vựng/,
    topic: /từ vựng/i,
    steps: (data) => [readNote(data, /từ vựng/i, 'Tìm ghi chú từ vựng'), 'Chọn từ cần ôn', 'Soạn câu hỏi'],
    result: (data) => {
      const note = findNote(data, /từ vựng/i)
      const words = note?.body.split(/[,\n]/).map((word) => word.replace(/[.\s]+$/, '').trim()).filter(Boolean).slice(0, 8) ?? []
      return {
        text: words.length ? `Mình soạn ${words.length} câu từ ghi chú “${note?.title}”. Che phần từ gốc lại rồi tự trả lời nhé.` : 'Mình chưa thấy ghi chú từ vựng nào, nên soạn sẵn khung để bạn điền từ.',
        card: {
          kind: 'note',
          title: 'Câu hỏi ôn từ vựng',
          body: (words.length ? words : ['[từ 1]', '[từ 2]', '[từ 3]']).map((word, index) => `${index + 1}. ${word}: ${['nghĩa là gì?', 'đặt một câu với từ này.', 'từ nào gần nghĩa?'][index % 3]}`).join('\n'),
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
