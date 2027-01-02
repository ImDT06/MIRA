import { Moon, Sun } from 'lucide-react'
import { useApp, useDark } from '../store/useApp'
import { IconButton } from './ui/Button'

export function ThemeToggle() {
  const setTheme = useApp((state) => state.setTheme)
  const dark = useDark()
  return (
    <IconButton label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'} onClick={() => setTheme(dark ? 'light' : 'dark')}>
      {dark ? <Sun size={20} /> : <Moon size={20} />}
    </IconButton>
  )
}
