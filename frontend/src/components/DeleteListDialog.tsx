import { useId, useState, type KeyboardEvent, type MouseEvent } from 'react'
import type { BoardList } from '../types'
import formStyles from './CardForm.module.css'
import styles from './CardDetailDialog.module.css'

type Props = {
  list: BoardList
  /** このリストに入っているカードの数（一緒に消える枚数として出す） */
  cardCount: number
  /**
   * 「削除する」を押したときに呼ぶ。成功したら、呼び出し側でボードからリストを消してダイアログを閉じる。
   * 失敗したら Error を投げる（そのメッセージをダイアログに出す）。
   */
  onDelete: () => Promise<void>
  /** 「キャンセル」/ Esc / ダイアログの外をクリックで閉じる */
  onCancel: () => void
}

/**
 * リスト削除の確認ダイアログ（docs/screens.md DL-01、UC-07 リストを削除する）。
 * 中のカードも一緒に消え、元に戻せないので、リストの名前と消えるカードの枚数を出して確かめてもらう。
 * うっかり Enter で消さないよう、開いたときのフォーカスは「キャンセル」に入れる。
 */
export function DeleteListDialog({ list, cardCount, onDelete, onCancel }: Props) {
  const titleId = useId()
  const messageId = useId()
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    if (deleting) return
    setError(null)
    setDeleting(true)
    try {
      // 消せたら、呼び出し側がダイアログを閉じる（このあと画面から消えるので、ここでは何もしない）
      await onDelete()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'リストを削除できませんでした。')
      setDeleting(false)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    if (!deleting) onCancel()
  }

  // 暗くなっている部分（ダイアログの外）を押したときだけ閉じる
  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !deleting) onCancel()
  }

  return (
    <div className={styles.backdrop} onClick={handleBackdropClick}>
      <div
        className={`${styles.dialog} ${styles.small}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.heading}>
            リストを削除しますか？
          </h2>
        </div>
        <p id={messageId} className={styles.confirmText}>
          「{list.name}」を削除します。
          {cardCount > 0 && `中のカード ${cardCount} 枚も一緒に消えます。`}
          削除すると元に戻せません。
        </p>
        {error && (
          <p className={`${formStyles.error} ${styles.viewError}`} role="alert">
            {error}
          </p>
        )}
        <div className={formStyles.actions}>
          <button
            type="button"
            className={formStyles.cancel}
            onClick={onCancel}
            disabled={deleting}
            autoFocus
          >
            キャンセル
          </button>
          <button
            type="button"
            className={formStyles.danger}
            onClick={() => void handleDelete()}
            disabled={deleting}
          >
            {deleting ? '削除中…' : '削除する'}
          </button>
        </div>
      </div>
    </div>
  )
}
