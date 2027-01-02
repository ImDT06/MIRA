import type { ReactNode } from 'react'
import { AddButton, Screen } from '../../layout/Screen'

const TITLES = { tasks: 'Việc', calendar: 'Lịch', notes: 'Ghi chú', goals: 'Mục tiêu' }

interface SpaceScreenProps {
  tab: keyof typeof TITLES
  addLabel: string
  onAdd: () => void
  wide?: boolean
  children: ReactNode
}

// Khung chung của Không gian. Việc và Lịch có trên thanh đáy; Ghi chú và Mục tiêu mở từ ngăn kéo nên có nút quay lại.
export const SpaceScreen = ({ tab, addLabel, onAdd, wide, children }: SpaceScreenProps) => (
  <Screen title={TITLES[tab]} wide={wide} back={tab === 'notes' || tab === 'goals' ? '/' : undefined} actions={<AddButton label={addLabel} onClick={onAdd} />}>
    {children}
  </Screen>
)
