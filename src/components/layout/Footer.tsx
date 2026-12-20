import type { ReactElement } from 'react'
import styles from './Footer.module.css'

export default function Footer(): ReactElement {
  return (
    <footer className={styles.footer}>
      <small>© {new Date().getFullYear()} Expense Tracker · Part of Eternivity</small>
    </footer>
  )
}
