import { FileQuestion } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/Controls'
import { Screen } from '../../layout/Screen'

// Liên kết trỏ tới một mục đã bị xóa.
export function Gone({ title, back }: { title: string; back: string }) {
  const navigate = useNavigate()
  return (
    <Screen title={title} back={back}>
      <EmptyState icon={<FileQuestion />} text="Mục này không còn nữa." action={<Button onClick={() => navigate(back, { replace: true })}>Về {title}</Button>} />
    </Screen>
  )
}
