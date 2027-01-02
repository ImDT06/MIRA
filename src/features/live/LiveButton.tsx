import { AudioLines } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { IconButton } from '../../components/ui/Button'
import { cn } from '../../lib/utils'

// Lối vào Live đặt ngay cạnh ô nhập, như nút chế độ giọng nói của các trợ lý AI hiện nay.
export function LiveButton({ className }: { className?: string }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (
    <IconButton label="Nói chuyện trực tiếp (Live)" tone="solid" className={cn('mira-orb size-12 text-white', className)} onClick={() => navigate('/live', { state: { from: pathname } })}>
      <AudioLines size={24} />
    </IconButton>
  )
}
