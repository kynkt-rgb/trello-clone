import type { Ref } from 'react'
import styles from './Header.module.css'

type Props = {
  /** 「＋ 新規」ボタン。フォームを閉じたときにフォーカスを戻すために使う */
  newButtonRef?: Ref<HTMLButtonElement>
  /** 「＋ 新規」を押したときに呼ぶ。ボードを読み込むまでは渡さない（ボタンを押せなくする） */
  onNewCard?: () => void
}

/** 画面上部のタイトルと「＋ 新規」ボタン（docs/screens.md 2-2 No.1・No.14） */
export function Header({ newButtonRef, onNewCard }: Props) {
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>マイボード</h1>
      <button
        ref={newButtonRef}
        type="button"
        className={styles.newButton}
        onClick={onNewCard}
        disabled={!onNewCard}
      >
        ＋ 新規
      </button>
    </header>
  )
}
