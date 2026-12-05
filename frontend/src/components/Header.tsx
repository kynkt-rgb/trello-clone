import styles from './Header.module.css'

/** 画面上部のタイトル（docs/screens.md 2-2 No.1） */
export function Header() {
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>マイボード</h1>
    </header>
  )
}
