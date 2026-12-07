import { useId, type KeyboardEvent, type MouseEvent } from 'react'
import type { Card } from '../types'
import { CardBadges } from './CardBadges'
import styles from './CardDetailDialog.module.css'

type Props = {
  card: Card
  /** カードが入っているリストの名前 */
  listName: string
  /** 今日の日付（"2026-12-10" の形） */
  today: string
  /** 「閉じる」/ Esc / ダイアログの外をクリックで閉じる */
  onClose: () => void
}

/**
 * カードの詳細ダイアログ（docs/screens.md DL-02）。
 * タイトル・リスト・優先度・期限・詳細（全文）を見るだけのダイアログ。書き換えはまだできない。
 */
export function CardDetailDialog({ card, listName, today, onClose }: Props) {
  const titleId = useId()

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
    }
  }

  // 暗くなっている部分（ダイアログの外）を押したときだけ閉じる。ダイアログの中を押しても閉じない
  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onClose()
  }

  return (
    <div className={styles.backdrop} onClick={handleBackdropClick}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.heading}>
            {card.text}
          </h2>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="閉じる"
            autoFocus
          >
            ×
          </button>
        </div>

        <dl className={styles.items}>
          <div className={styles.item}>
            <dt className={styles.label}>リスト</dt>
            <dd className={styles.value}>{listName}</dd>
          </div>
          <div className={styles.item}>
            <dt className={styles.label}>優先度</dt>
            <dd className={styles.value}>
              {card.priority ? (
                <CardBadges priority={card.priority} due={null} today={today} />
              ) : (
                <span className={styles.none}>なし</span>
              )}
            </dd>
          </div>
          <div className={styles.item}>
            <dt className={styles.label}>期限</dt>
            <dd className={styles.value}>
              {card.due ? (
                <CardBadges priority={null} due={card.due} today={today} fullDate />
              ) : (
                <span className={styles.none}>なし</span>
              )}
            </dd>
          </div>
          <div className={styles.item}>
            <dt className={styles.label}>詳細</dt>
            <dd className={styles.value}>
              {card.description ? (
                <p className={styles.description}>{card.description}</p>
              ) : (
                <span className={styles.none}>なし</span>
              )}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
