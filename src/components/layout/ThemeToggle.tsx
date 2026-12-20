import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import styles from './InfoToggle.module.css'

export type ThemeMode = 'light' | 'dark'

export type ThemeToggleProps = {
  defaultTheme?: ThemeMode
  theme?: ThemeMode
  onToggle?: (nextTheme: ThemeMode) => void
  className?: string
  id?: string
}

export function ThemeToggle({ defaultTheme = 'dark', theme, onToggle, className = '', id }: ThemeToggleProps) {
  const [own, setOwn] = useState<ThemeMode>(defaultTheme)
  const current = theme ?? own
  const isDark = current === 'dark'
  const label = isDark ? 'Use light theme' : 'Use dark theme'

  const toggle = () => {
    const next: ThemeMode = isDark ? 'light' : 'dark'
    if (theme === undefined) setOwn(next)
    onToggle?.(next)
  }

  return (
    <button type="button" id={id} className={`${styles.toggle} ${className}`.trim()} aria-label={label} title={label} onClick={toggle}>
      {isDark ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
    </button>
  )
}

export default ThemeToggle
