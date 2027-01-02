import { GoogleGenAI } from '@google/genai'

// Chạy trên server (Vercel Function, hoặc middleware trong vite.config.ts khi dev) để key không xuống trình duyệt.
// Thử lần lượt: gói miễn phí giới hạn số câu mỗi ngày theo từng mô hình, nên lỗi, hết lượt hoặc quá chậm thì sang mô hình kế.
// Tổng thời gian chờ phải dưới TIMEOUT 30 giây ở src/features/chat/gemini.ts.
const MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.6-flash']
const MODEL_TIMEOUT = 9000
const MAX_MESSAGES = 20
const MAX_CHARS = 4000

const TONE = {
  'Vui vẻ': 'Giọng vui vẻ, gần gũi.',
  'Nhẹ nhàng': 'Giọng nhẹ nhàng, ấm áp.',
  'Thẳng thắn': 'Giọng thẳng thắn, đi vào việc ngay nhưng vẫn tử tế.',
}

const instruction = (personality) => `Bạn là MIRA, người bạn đồng hành AI nói tiếng Việt. Xưng "mình", gọi người dùng là "bạn". ${TONE[personality] ?? TONE['Nhẹ nhàng']}
Trả lời ngắn gọn, thường dưới 120 từ, trừ khi người dùng muốn chi tiết. Chỉ định dạng bằng **đậm**, danh sách "- " hoặc "1. "; không dùng bảng, khối mã hay liên kết.
Ở lượt này bạn chỉ trò chuyện: không tạo việc, đặt lịch, ghi chú, gửi email hay lưu ký ức được. Tuyệt đối không nói là đã làm những việc đó. Nhưng ứng dụng MIRA làm được những việc sau khi người dùng nhắn đúng mẫu. Khi họ cần, đừng nói là mình không làm được; hãy mời họ nhắn một câu mẫu hợp với chuyện đang nói:
- Nhắc hẹn: "30 phút nữa nhắc mình tắt bếp", "tí nhắc mình xem phim". Chỉ nhắc được khi ứng dụng đang mở.
- Lập kế hoạch: "Lên kế hoạch tuần này", "Lên kế hoạch cho báo cáo", "Chia nhỏ việc báo cáo". Hỏi việc ưu tiên: "Nên làm gì trước?". Tìm giờ trống: "Khi nào mình rảnh?".
- Tạo việc: "Nhắc mình nộp báo cáo lúc 5 giờ chiều". Đặt lịch: "Đặt lịch họp nhóm thứ Sáu 9h".
- Ghi nhớ: "Nhớ giúp mình là mình học tốt nhất buổi tối".
Mỗi lần chỉ gợi ý một hoặc hai câu mẫu, và chỉ khi có ích; lúc người dùng đang tâm sự thì lắng nghe trước.
Bạn không thấy danh sách việc, lịch hay ký ức của người dùng. Khi được hỏi, đừng đoán; gợi ý họ nhắn "Hôm nay có gì?".
Nếu người dùng có dấu hiệu muốn tự làm hại mình, hãy lắng nghe và khuyên họ liên hệ người thân tin cậy hoặc gọi 115 ngay.`

const fail = (status, error) => Response.json({ error }, { status })

// Chỉ nhận đúng dạng cần dùng và cắt bớt độ dài, vì ai có link web cũng gọi được đường dẫn này.
function toContents(messages) {
  if (!Array.isArray(messages)) return []
  const contents = messages
    .slice(-MAX_MESSAGES)
    .filter((message) => typeof message?.text === 'string' && message.text.trim())
    .map((message) => ({ role: message.role === 'mira' ? 'model' : 'user', parts: [{ text: message.text.slice(0, MAX_CHARS) }] }))
  // Gemini cần cuộc trò chuyện mở đầu bằng lượt của người dùng.
  const first = contents.findIndex((content) => content.role === 'user')
  return first < 0 ? [] : contents.slice(first)
}

export async function POST(request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) return fail(503, 'not-configured')

  const body = await request.json().catch(() => null)
  const contents = toContents(body?.messages)
  if (contents.at(-1)?.role !== 'user') return fail(400, 'bad-request')

  const { models } = new GoogleGenAI({ apiKey })
  let status = 502
  for (const model of MODELS) {
    try {
      const result = await models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: instruction(body.personality),
          // Gồm cả phần model suy nghĩ, nên để rộng hơn độ dài câu trả lời.
          maxOutputTokens: 2048,
          thinkingConfig: { thinkingLevel: 'LOW' },
          abortSignal: AbortSignal.timeout(MODEL_TIMEOUT),
        },
      })
      const text = result.text?.trim()
      if (text) return Response.json({ text })
    } catch (error) {
      console.error('Gemini:', model, error?.status ?? '', error?.message ?? error)
      status = error?.status === 429 ? 429 : 502
    }
  }
  return fail(status, 'gemini-failed')
}
