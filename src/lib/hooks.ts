import { useEffect, useState } from 'react'

export const WIDE = '(min-width: 1024px)'

export const MEDIUM = '(min-width: 768px)'

export function useMedia(media: string) {
  const [matches, setMatches] = useState(() => matchMedia(media).matches)
  useEffect(() => {
    const query = matchMedia(media)
    const onChange = () => setMatches(query.matches)
    onChange()
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [media])
  return matches
}

// Màn rộng đủ chỗ cho bố cục hai cột (D2.1.1 mục 4).
export const useWide = () => useMedia(WIDE)

const read = () => {
  const now = new Date()
  return now.getHours() * 60 + now.getMinutes()
}

// Số phút tính từ đầu ngày, tự cập nhật để lời chào và lịch không bị cũ khi mở app lâu.
export function useMinutes() {
  const [minutes, setMinutes] = useState(read)
  useEffect(() => {
    const timer = setInterval(() => setMinutes(read()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return minutes
}
