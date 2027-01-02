import { addDays, dueLabel, fromMinutes, isEmail, toMinutes, uid, WEEKDAYS } from '../../lib/utils'
import { isOpenTask, PRIORITY_RANK, visibleEvents } from '../../store/selectors'
import { agentReply, dateFor, decisionOf, eventTimeReply, HELP } from '../agent/intents'
import { capitalize, cut, DAY_PHRASE, fold, parseDay, parseTimes, TIME_PHRASE } from '../agent/language'
import { createJob, PLANS } from '../jobs/plans'
import type { Attachment, Card, ChatContext, Conversation, EmailCard, Mood, Slot, UserData } from '../../store/types'
import type { MessageRef } from './actions'

export interface Reply {
  text: string
  tool?: { running: string; done: string }
  card?: Card
  ctx?: ChatContext
  usedMemoryIds?: string[]
  effect?: (data: UserData, conversation: Conversation) => void
  // Việc MIRA làm ngay theo lời người dùng, chạy trước khi câu trả lời hiện ra.
  act?: () => void
  // Câu gợi ý để trả lời nhanh, chạm hay gõ đều được.
  replies?: string[]
  // Màn cần mở sau khi trả lời.
  open?: string
  // Email cần mở bước xác nhận cuối.
  email?: MessageRef
  // Kịch bản không hiểu câu này; engine sẽ hỏi Gemini, không được thì mới dùng text.
  unknown?: boolean
}

export const SUGGESTIONS = [
  { label: 'Chia sẻ áp lực', prompt: 'Mình thấy áp lực vì deadline quá' },
  { label: 'Xếp lịch ôn IELTS', prompt: 'Xếp giúp mình lịch ôn IELTS' },
  { label: 'Soạn email', prompt: 'Soạn giúp mình mail xin thầy dời buổi họp sang thứ Sáu' },
  { label: 'Hôm nay mình kiệt sức', prompt: 'Hôm nay mình kiệt sức quá' },
  { label: 'Giao MIRA làm dàn ý', prompt: 'Chuẩn bị giúp mình dàn ý thuyết trình đồ án' },
]

// Chỉ dùng trí nhớ đã được duyệt, và không dùng khi tắt trí nhớ hoặc đang ở trò chuyện tạm thời.
const memoryAllowed = (data: UserData, conversation: Conversation) => data.memoryEnabled && !conversation.temporary

const findMemory = (data: UserData, conversation: Conversation, pattern: RegExp) =>
  memoryAllowed(data, conversation)
    ? data.memories.find((memory) => memory.status === 'active' && pattern.test(memory.content))
    : undefined

export const slotLabel = (slot: Slot) => `${WEEKDAYS[slot.weekday]} · ${slot.start}–${slot.end}`

const pressureReply = (data: UserData, conversation: Conversation): Reply => {
  const chunking = findMemory(data, conversation, /chia nhỏ/i)
  const greeting = { 'Nhẹ nhàng': 'Nghe bạn đang phải gồng nhiều thật.', 'Vui vẻ': 'Ôi, nghe mệt thật đó, cảm ơn bạn đã kể với mình.', 'Thẳng thắn': 'Deadline đang dồn thì mình xử lý từng việc.' }[data.settings.personality]
  const opening = chunking
    ? `${greeting} Lần trước bạn đã vượt qua bằng cách chia nhỏ việc, mình thử lại cách đó nhé?\n\nBạn kể mình nghe deadline nào đang đè nặng nhất.`
    : `${greeting} Bạn kể mình nghe deadline nào đang đè nặng nhất nhé, mình cùng gỡ từng phần.`

  const alreadyKnown = data.memories.some((memory) => /tập trung/i.test(memory.content))
  if (!memoryAllowed(data, conversation) || alreadyKnown) {
    return { text: opening, usedMemoryIds: chunking ? [chunking.id] : [] }
  }

  const memoryId = uid()
  const content = 'Buổi chiều dễ mất tập trung'
  const purpose = 'Để MIRA xếp việc khó vào buổi sáng'
  return {
    text: `${opening}\n\nBạn cũng hay nhắc là chiều đến khó tập trung, mình muốn ghi nhớ điều này nếu bạn đồng ý.`,
    usedMemoryIds: chunking ? [chunking.id] : [],
    card: {
      kind: 'memory',
      memoryId,
      content,
      purpose,
      state: 'proposed',
    },
    // Thẻ bị bỏ qua vẫn nằm ở đầu màn Trí nhớ, không tự lưu.
    effect: (draft) => {
      const today = addDays(0)
      draft.memories.unshift({
        id: memoryId,
        content,
        purpose,
        source: 'Từ cuộc trò chuyện',
        createdAt: today,
        updatedAt: today,
        status: 'pending',
      })
    },
  }
}

const askScheduleDetail = (data: UserData): Reply => {
  const calendar = data.connections.calendar
  return {
    text: `${calendar ? 'Mình đã xem qua lịch của bạn.' : 'Mình chưa xem được lịch Google nên sẽ đề xuất theo lịch trong MIRA.'} **Mỗi buổi bao lâu**, và bạn muốn học vào **buổi nào**?`,
    tool: calendar ? { running: 'Đang xem Google Calendar…', done: 'Đã xem lịch tuần này' } : undefined,
    ctx: { awaiting: 'ielts-detail' },
  }
}

const scheduleReply = (text: string, data: UserData, conversation: Conversation): Reply => {
  const duration = Number(/(\d+)\s*phút/.exec(text)?.[1] ?? 90)
  const start = /tối/.test(text) ? '19:30' : /chiều/.test(text) ? '14:00' : '08:00'
  const startMinutes = toMinutes(start)
  const end = fromMinutes(startMinutes + duration)

  const free = [1, 3, 5, 2, 4, 6].filter(
    (weekday) =>
      !visibleEvents(data).some(
        (event) =>
          event.weekday === weekday && toMinutes(event.start) < startMinutes + duration && toMinutes(event.end) > startMinutes,
      ),
  )
  const slots: Slot[] = free.map((weekday) => ({ id: uid(), weekday, start, end }))

  // Ký ức về buổi dễ tập trung chỉ giải thích được cho khung sáng, không gắn vào lựa chọn buổi khác.
  const focusMemory = startMinutes < 12 * 60 ? findMemory(data, conversation, /tập trung/i) : undefined
  const reason = focusMemory ? `Mình nhớ “${focusMemory.content}”, nên chọn các khung còn trống vào buổi sáng.` : 'Đây là các khung còn trống trong tuần.'

  return {
    text: `${reason} Bạn bỏ hay thêm khung nào cũng được, ổn thì nhắn “ok” nhé.`,
    usedMemoryIds: focusMemory ? [focusMemory.id] : [],
    ctx: { awaiting: undefined },
    card: {
      kind: 'schedule',
      title: 'Ôn IELTS',
      slots: slots.slice(0, 3).sort((a, b) => a.weekday - b.weekday),
      alternatives: slots.slice(3).sort((a, b) => a.weekday - b.weekday),
      state: 'draft',
    },
  }
}

const EMAIL_IDEA = /dời|hoãn|nghỉ|cảm ơn|hỏi|báo|nộp|nhắc|mời|xin/

// Thiếu người nhận hoặc ý chính thì hỏi lại trước khi tạo thẻ nháp (P1 FR-02).
const emailReply = (original: string, draft: ChatContext['emailDraft'] = {}, followUp = false): Reply => {
  const to = original.match(/[^\s,;]+@[^\s,;]+\.[^\s,;]+/)?.[0].replace(/\.$/, '') ?? draft.to
  const rest = original.replace(/[^\s,;]+@[^\s,;]+/, '').trim()
  const idea = draft.idea ?? (EMAIL_IDEA.test(rest.toLowerCase()) || (followUp && !to && rest.length > 3) ? rest : undefined)

  if (!to || !idea) {
    const question =
      !to && !idea
        ? 'Bạn muốn **gửi cho ai** (địa chỉ email), và **ý chính** là gì?'
        : !to
          ? 'Mình nắm được ý chính rồi. Bạn cho mình xin **địa chỉ email người nhận** nhé.'
          : 'Mình có địa chỉ rồi. **Ý chính** bạn muốn nói là gì?'
    return { text: question, ctx: { awaiting: 'email-detail', emailDraft: { to, idea } } }
  }

  const teacher = /thầy|cô/.exec(idea.toLowerCase())?.[0]
  const greeting = teacher ? `Em chào ${teacher},` : 'Chào bạn,'
  const closing = teacher ? `Em cảm ơn ${teacher}.` : 'Cảm ơn bạn.'
  const postpone = /dời|hoãn/.test(idea.toLowerCase())
  const self = teacher ? 'Em' : 'Mình'
  const middle = postpone
    ? `Tuần này ${self.toLowerCase()} có việc đột xuất nên không thể tham dự buổi họp như đã hẹn. ${self} xin phép dời buổi họp sang thứ Sáu nếu ${teacher ?? 'bạn'} thuận tiện.`
    : `${self} viết thư này về việc: ${idea.replace(/^soạn( giúp mình)?( một)?( mail| email| thư)?( cho)?\s*/i, '')}.`
  return {
    text: 'Mình soạn nháp ở dưới rồi, chưa gửi đi đâu cả. Bạn sửa thẳng trên thẻ, hoặc nhắn “thêm lời xin lỗi”, “gửi đi”, “bỏ nháp”.',
    ctx: { awaiting: undefined, emailDraft: undefined },
    card: {
      kind: 'email',
      to,
      subject: postpone ? 'Xin dời buổi họp sang thứ Sáu' : `Về việc ${idea.replace(/^soạn( giúp mình)?( một)?( mail| email| thư)?( cho)?\s*/i, '').slice(0, 48)}`,
      body: `${greeting}\n\n${middle}\n\n${closing}`,
      state: 'draft',
    },
  }
}

const editEmailReply = (text: string, messageId: string): Reply | null => {
  const address = text.match(/[^\s,;]+@[^\s,;]+/)?.[0]
  const addApology = /xin lỗi|báo muộn/.test(text)
  if (!(address && isEmail(address)) && !addApology) return null
  return {
    text: 'Mình đã cập nhật bản nháp ở trên. Ổn thì nhắn “gửi đi” nhé.',
    effect: (_, conversation) => {
      const card = conversation.messages.find((message) => message.id === messageId)?.card as EmailCard | undefined
      if (!card) return
      if (address) {
        card.to = address
        card.toError = undefined
      }
      if (addApology && !card.body.includes('báo muộn')) {
        card.body = card.body.replace('Em cảm ơn thầy.', 'Em xin lỗi thầy vì đã báo muộn.\n\nEm cảm ơn thầy.')
      }
    },
  }
}

const exhaustedReply = (data: UserData): Reply => {
  const today = addDays(0)
  const tomorrow = addDays(1)
  const open = data.tasks
    .filter((task) => task.due === today && isOpenTask(task))
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
  // Chỉ dựa vào hạn và mức ưu tiên đã có: việc quan trọng luôn được giữ lại.
  const movable = open.filter((task) => task.priority !== 'Cao')
  const kept = open.filter((task) => task.priority === 'Cao')
  const setSlow: Reply['effect'] = (draft) => {
    draft.slowDate = addDays(0)
  }

  if (movable.length === 0) {
    return {
      text: 'Mình nghe rồi. Hôm nay bạn không có việc nào cần dời, nên cứ nghỉ một chút nhé. Nếu cảm giác này kéo dài, nói chuyện với người bạn tin tưởng cũng giúp nhẹ hơn nhiều.',
      effect: setSlow,
    }
  }
  return {
    text: `Mình nghe rồi, hôm nay mình đi chậm lại nhé. ${kept.length ? `Mình giữ “${kept[0].title}” vì đó là việc quan trọng, và đề xuất` : 'Mình đề xuất'} dời **${movable.length} việc** chưa gấp sang mai.\n\nNếu cảm giác này kéo dài, nghỉ ngơi hoặc nói chuyện với người bạn tin tưởng sẽ giúp nhẹ hơn nhiều.`,
    effect: setSlow,
    card: {
      kind: 'reschedule',
      items: movable.map((task) => ({ taskId: task.id, title: task.title, from: task.due, to: tomorrow })),
      keep: kept.map((task) => (task.time ? `${task.title} (${task.time})` : task.title)).join(', ') || undefined,
      state: 'draft',
    },
  }
}

const taskReply = (original: string): Reply => {
  const text = fold(original)
  const [time] = parseTimes(text)
  const day = parseDay(text)
  const title = cut(
    original,
    /^(nho nhac|nhac|them|tao)( giup minh| giup| cho minh)?( viec| task| cong viec)?( minh| toi| em| to)?\b/,
    TIME_PHRASE,
    DAY_PHRASE,
    /\b(nhe|nha|giup minh|gium)\b/,
    /\b(quan trong|gap|khan cap|khan)$/,
  )
  const due = time || day ? dateFor(day, time) : ''
  const at = [due && dueLabel(due).toLowerCase(), time].filter(Boolean).join(', ')
  return {
    text: `Mình chuẩn bị việc này${at ? `, hạn ${at}` : ''}. ${time ? 'Nhắn “ok” là mình thêm ngay, tới giờ mình nhắc.' : 'Nhắn “ok” là mình thêm ngay, hoặc nói lúc nào cần nhắc.'}`,
    replies: time ? undefined : ['30 phút nữa', 'Tối nay'],
    card: { kind: 'task', title: capitalize(title) || 'Việc mới', due, time, priority: /\b(quan trong|gap|khan)\b/.test(text) ? 'Cao' : 'Vừa', state: 'draft' },
  }
}

const noteReply = (original: string): Reply => {
  const body = (original.split(':').slice(1).join(':') || original).trim()
  const sentence = body.charAt(0).toUpperCase() + body.slice(1)
  return {
    text: 'Mình chuẩn bị ghi chú này. Nhắn “ok” là mình lưu ngay.',
    card: { kind: 'note', title: sentence.slice(0, 40), body: sentence, state: 'draft' },
  }
}

// Việc cần nhiều bước thì MIRA làm ở nền, xong mới gửi kết quả vào cuộc trò chuyện này.
const jobReply = (text: string, data: UserData, conversation: Conversation): Reply | null => {
  // Đang kể chuyện mệt mỏi thì lắng nghe trước, không nhảy vào làm việc.
  if (/áp lực|căng thẳng|kiệt sức|quá tải|mệt|\blo\b/.test(text)) return null
  const plan = PLANS.find((item) => item.match.test(text))
  if (!plan) return null
  if (conversation.temporary) return { text: 'Trò chuyện tạm thời không được lưu nên mình không làm nền ở đây được. Bạn tắt **Tạm thời** rồi nhờ lại mình nhé.' }
  if (data.jobs.some((job) => job.planId === plan.id && job.status === 'running' && data.conversations.some((item) => item.id === job.conversationId))) {
    return { text: `Mình đang làm **${plan.title}** rồi, xong mình nhắn bạn ngay nhé.` }
  }
  const job = createJob(plan.id, conversation.id, data)
  return {
    text: 'Mình nhận việc này rồi. Bạn cứ làm việc khác hoặc rời màn này, xong mình nhắn nhé.',
    card: { kind: 'job', planId: plan.id, jobId: job.id },
    effect: (draft) => {
      draft.jobs.unshift(job)
    },
  }
}

// Nhắn rằng mình mệt hay căng thẳng cũng là một lần check-in trong ngày.
const withMood = (mood: Mood, reply: Reply): Reply => ({
  ...reply,
  effect: (data, conversation) => {
    data.checkin = { date: addDays(0), mood }
    reply.effect?.(data, conversation)
  },
})

const SCHEDULE_DETAIL = /\d|sáng|trưa|chiều|tối|tiếng|nào cũng|tùy|sao cũng|mặc định/

// Kịch bản theo các luồng F3–F6; thứ tự kiểm tra ưu tiên câu trả lời nối tiếp cuộc trò chuyện đang dở.
export function buildReply(original: string, data: UserData, conversation: Conversation, attachments: Attachment[] = []): Reply {
  const text = original.toLowerCase()
  const { awaiting, emailMessageId, emailDraft } = conversation.ctx
  const attachmentReply: Reply = {
    text: `Mình đã nhận ${attachments.map((item) => `“${item.name}”`).join(', ')}. Bản demo này chưa đọc được nội dung tệp, nên bạn cho mình biết bạn muốn làm gì với nó nhé.`,
  }

  if (attachments.length > 0 && !text.trim()) return attachmentReply

  if (awaiting === 'event-time') {
    const event = eventTimeReply(original, conversation.ctx.eventDraft)
    if (event) return event
    if (decisionOf(original) === 'no') return { text: 'Được, mình không đặt lịch này.', ctx: { awaiting: undefined, eventDraft: undefined } }
  }
  if (awaiting === 'ielts-detail') {
    if (decisionOf(original) === 'no') return { text: 'Được, khi nào cần xếp lịch bạn nhắn mình nhé.', ctx: { awaiting: undefined } }
    // Người dùng chuyển sang chuyện khác giữa chừng thì làm theo câu mới, không ép trả lời tiếp.
    const other = SCHEDULE_DETAIL.test(text) ? null : agentReply(original, data, conversation)
    return other ?? scheduleReply(text, data, conversation)
  }
  if (awaiting === 'email-detail') {
    if (/^(thôi|hủy|không cần)/.test(text)) return { text: 'Được, mình dừng soạn email nhé.', ctx: { awaiting: undefined, emailDraft: undefined } }
    return emailReply(original, emailDraft, true)
  }
  if (emailMessageId) {
    const edit = editEmailReply(text, emailMessageId)
    if (edit) return edit
  }
  // Email đang chờ gửi vẫn nhận “bỏ nháp”, “gửi đi” qua agentReply.
  if (emailMessageId && /^bỏ( bản)? nháp/.test(text)) return agentReply('thôi', data, conversation)!
  const agent = agentReply(original, data, conversation)
  if (agent) return agent
  const plain = fold(original).trim()
  if (/^(ghi lai|ghi chu|tao ghi chu|them ghi chu|luu ghi chu)\b/.test(plain) || /ghi lại|ghi chú/.test(text)) return noteReply(original)
  if (/^(nhac|nho nhac)\b|^(them|tao)( giup minh)? (viec|task|cong viec)\b/.test(plain)) return taskReply(original)
  const job = jobReply(text, data, conversation)
  if (job) return job
  if (/soạn.*(mail|thư)|(gửi|viết).*(mail|thư)|(mail|email).*(thầy|cô)/.test(text)) return emailReply(original)
  if (/ielts|lịch ôn|xếp.*lịch/.test(text)) return askScheduleDetail(data)
  if (/kiệt sức|quá tải|mệt/.test(text)) return withMood('Mệt', exhaustedReply(data))
  if (/áp lực|deadline|căng thẳng|\blo\b/.test(text)) return withMood('Căng thẳng', pressureReply(data, conversation))
  if (/^(chào|xin chào|hello|hi)\b/.test(text)) return { text: 'Chào bạn. Hôm nay mình giúp gì được cho bạn?' }
  if (attachments.length > 0) return attachmentReply
  return {
    unknown: true,
    text: `Mình chưa hiểu câu này. Bạn thử nhắn như các ví dụ sau nhé:\n\n${HELP}`,
  }
}
