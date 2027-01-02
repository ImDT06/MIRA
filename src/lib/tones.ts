// Màu dữ liệu theo nghĩa hoặc theo nhóm. Tên lớp viết đầy đủ để Tailwind nhận ra.
export type DataTone = 'teal' | 'blue' | 'amber' | 'coral'

export const DATA_TONES: DataTone[] = ['teal', 'blue', 'amber', 'coral']

export const TONE_FILL: Record<DataTone, string> = {
  teal: 'bg-teal',
  blue: 'bg-blue',
  amber: 'bg-amber',
  coral: 'bg-coral',
}

export const TONE_SOFT: Record<DataTone, string> = {
  teal: 'bg-teal-soft text-teal-strong',
  blue: 'bg-blue-soft text-blue-strong',
  amber: 'bg-amber-soft text-amber-strong',
  coral: 'bg-coral-soft text-coral-strong',
}

// Cùng một khóa luôn ra cùng một màu, nên mỗi mục tiêu hay mẫu tự động hóa giữ màu của nó qua mọi màn.
export function toneFor(key: string): DataTone {
  let hash = 0
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return DATA_TONES[hash % DATA_TONES.length]
}
