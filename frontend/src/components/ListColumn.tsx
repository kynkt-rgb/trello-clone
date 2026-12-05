import type { BoardList, Card } from '../types'
import { CardItem } from './CardItem'
import styles from './ListColumn.module.css'

type Props = {
  list: BoardList
  /** このリストに入っているカード（上から順） */
  cards: Card[]
  /** 今日の日付（"2026-12-10" の形） */
  today: string
}

/** リスト（列）1つ分。タイトルと、中のカードを上から並べる（docs/screens.md 2-2 No.2・No.3） */
export function ListColumn({ list, cards, today }: Props) {
  return (
    <section className={styles.list} aria-label={list.name}>
      <h2 className={styles.title}>{list.name}</h2>
      <div className={styles.cards}>
        {cards.map((card) => (
          <CardItem key={card.id} card={card} today={today} />
        ))}
      </div>
    </section>
  )
}
