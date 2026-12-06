import type { Card } from '../types'
import { CardBadges } from './CardBadges'
import styles from './CardItem.module.css'

type Props = {
  card: Card
  /** 今日の日付（"2026-12-10" の形） */
  today: string
}

/**
 * カード1枚分（docs/screens.md 2-2 No.5）。
 * 1行目にカードの文字（タイトル）、詳細があればその下に詳細、最後に優先順位と期限の印を出す。
 * 文字は React の普通の表示方法で出すので、HTML として動くことはない（docs/non-functional.md のセキュリティ）。
 */
export function CardItem({ card, today }: Props) {
  return (
    <article className={styles.card}>
      <p className={styles.text}>{card.text}</p>
      {card.description && <p className={styles.description}>{card.description}</p>}
      <CardBadges priority={card.priority} due={card.due} today={today} />
    </article>
  )
}
