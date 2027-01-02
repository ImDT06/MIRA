import { Wifi, WifiOff } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { cn } from '../lib/utils'

const subscribe = (notify: () => void) => {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => {
    window.removeEventListener('online', notify)
    window.removeEventListener('offline', notify)
  }
}

export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true)

// Báo mất mạng ở đầu màn (Nielsen: hiển thị trạng thái hệ thống). Có mạng lại thì báo 2 giây rồi ẩn.
export function OfflineBanner() {
  const online = useOnline()
  const [back, setBack] = useState(false)
  const [wasOffline, setWasOffline] = useState(!online)

  useEffect(() => {
    if (!online) return setWasOffline(true)
    if (!wasOffline) return
    setBack(true)
    const timer = setTimeout(() => {
      setBack(false)
      setWasOffline(false)
    }, 2200)
    return () => clearTimeout(timer)
  }, [online, wasOffline])

  const visible = !online || back
  return (
    <div aria-live="polite" className="pointer-events-none absolute inset-x-0 top-[calc(var(--safe-top)+8px)] z-[60] flex justify-center px-4">
      <div
        className={cn(
          't-small flex items-center gap-2 rounded-full bg-snack-bg px-4 py-2 font-medium text-snack-text shadow-float transition-[transform,opacity] duration-300 ease-out',
          visible ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0',
        )}
      >
        {online ? <Wifi size={16} className="text-success-line" aria-hidden="true" /> : <WifiOff size={16} aria-hidden="true" />}
        {visible && (online ? 'Đã kết nối lại' : 'Ngoại tuyến · vẫn lưu trên máy')}
      </div>
    </div>
  )
}
