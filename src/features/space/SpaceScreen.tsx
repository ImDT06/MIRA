import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Segmented } from '../../components/ui/Controls'
import { Fab, Screen } from '../../layout/Screen'

const TABS = [
  { value: 'tasks', label: 'Việc' },
  { value: 'calendar', label: 'Lịch' },
  { value: 'notes', label: 'Ghi chú' },
  { value: 'goals', label: 'Mục tiêu' },
]

interface SpaceScreenProps {
  tab: 'tasks' | 'calendar' | 'notes' | 'goals'
  addLabel: string
  onAdd: () => void
  wide?: boolean
  children: ReactNode
}

// Khung chung của Không gian: thanh tab con dính lên đầu khi cuộn, nút nổi “+” để tự tạo.
export function SpaceScreen({ tab, addLabel, onAdd, wide, children }: SpaceScreenProps) {
  const navigate = useNavigate()
  return (
    <Screen
      title="Không gian"
      wide={wide}
      sticky={<Segmented label="Không gian" value={tab} onChange={(value) => navigate(`/space/${value}`)} options={TABS} />}
      fab={
        <Fab label={addLabel} onClick={onAdd}>
          <Plus size={26} />
        </Fab>
      }
    >
      {children}
    </Screen>
  )
}
