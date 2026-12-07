import { useDroppable } from '@dnd-kit/core'
import { Fragment } from 'react'
import type { BoardList, Card } from '../types'
import { CardItem } from './CardItem'
import styles from './ListColumn.module.css'

type Props = {
  list: BoardList
  /** このリストに入っているカード（上から順） */
  cards: Card[]
  /** 今日の日付（"2026-12-10" の形） */
  today: string
  /** カードを押したときに呼ぶ（詳細ダイアログを開く） */
  onOpenCard: (card: Card) => void
  /** ドラッグ中に、このリストへカードを落とそうとしているとき true（リストに色を付ける） */
  isDropTarget: boolean
  /** 青い線を出す位置（何枚目のカードの前か。カードの数なら一番下）。出さないときは null */
  dropLineIndex: number | null
}

/**
 * リスト（列）1つ分。タイトルと、中のカードを上から並べる（docs/screens.md 2-2 No.2・No.3）。
 * リスト全体が、ドラッグしたカードを落とせる場所になる（カードが 0 枚でも落とせる）。
 */
export function ListColumn({ list, cards, today, onOpenCard, isDropTarget, dropLineIndex }: Props) {
  const { setNodeRef } = useDroppable({ id: `list-${list.id}`, data: { listId: list.id } })
  const dropLine = <div className={styles.dropLine} aria-hidden="true" />

  return (
    <section
      ref={setNodeRef}
      className={`${styles.list} ${isDropTarget ? styles.dropTarget : ''}`}
      aria-label={list.name}
      // ドラッグ中に、どのカードの前に入るかを計算するとき、このリストのカードを探す印
      data-list-id={list.id}
    >
      <h2 className={styles.title}>{list.name}</h2>
      <div className={styles.cards}>
        {cards.map((card, i) => (
          <Fragment key={card.id}>
            {dropLineIndex === i && dropLine}
            <CardItem card={card} today={today} onOpen={onOpenCard} />
          </Fragment>
        ))}
        {dropLineIndex === cards.length && dropLine}
      </div>
    </section>
  )
}
