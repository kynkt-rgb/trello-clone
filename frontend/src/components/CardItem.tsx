import type { Card } from '../types'
import { CardBadges } from './CardBadges'
import styles from './CardItem.module.css'

type Props = {
  card: Card
  /** 今日の日付（"2026-12-10" の形） */
  today: string
  /** カードを押したときに呼ぶ */
  onOpen: (card: Card) => void
}

/**
 * カード1枚分（docs/screens.md 2-2 No.5）。
 * 1行目にカードの文字（タイトル）、詳細があればその下に詳細、最後に優先順位と期限の印を出す。
 * 文字は React の普通の表示方法で出すので、HTML として動くことはない（docs/non-functional.md のセキュリティ）。
 *
 * タイトルをボタンにして、その押せる範囲をカード全体に広げている（CSS の .open::after）。
 * カード全体を 1 つのボタンにしないのは、あとでカードの中に「×」ボタンを置くため（ボタンの中にボタンは置けない）。
 */
export function CardItem({ card, today, onOpen }: Props) {
  return (
    <article className={styles.card}>
      <p className={styles.text}>
        <button
          type="button"
          className={styles.open}
          aria-haspopup="dialog"
          // ダイアログを閉じたとき、このボタンを探してフォーカスを戻すための印（カードが別のリストへ移っても探せる）
          data-card-id={card.id}
          onClick={() => onOpen(card)}
        >
          {card.text}
        </button>
      </p>
      {card.description && <p className={styles.description}>{card.description}</p>}
      <CardBadges priority={card.priority} due={card.due} today={today} />
    </article>
  )
}
