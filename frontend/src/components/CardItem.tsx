import { useDraggable } from '@dnd-kit/core'
import type { Ref } from 'react'
import type { Card } from '../types'
import { CardBadges } from './CardBadges'
import styles from './CardItem.module.css'

type Props = {
  card: Card
  /** 今日の日付（"2026-12-10" の形） */
  today: string
  /** カードを押したときに呼ぶ */
  onOpen: (card: Card) => void
  /** タイトルのボタンに付ける ref（詳細ダイアログを閉じたとき、ここにフォーカスを戻す） */
  buttonRef?: Ref<HTMLButtonElement>
}

/**
 * カード1枚分（docs/screens.md 2-2 No.5）。
 * 1行目にカードの文字（タイトル）、詳細があればその下に詳細、最後に優先順位と期限の印を出す。
 * 文字は React の普通の表示方法で出すので、HTML として動くことはない（docs/non-functional.md のセキュリティ）。
 *
 * タイトルをボタンにして、その押せる範囲をカード全体に広げている（CSS の .open::after）。
 * カード全体を 1 つのボタンにしないのは、あとでカードの中にほかのボタンを置けるようにするため（ボタンの中にボタンは置けない）。
 * カードの削除は、ドラッグと押し間違えないよう、ボードのカードではなく詳細ダイアログの「削除」から行う。
 *
 * カードはつかんで動かせる（UC-04 カードを移動する）。少しも動かさずに離したときは、ふつうのクリックとして詳細を開く。
 * ドラッグ中は、元の場所のカードを半透明にする（ポインターについて動くのは Board の DragOverlay の CardPreview）。
 */
export function CardItem({ card, today, onOpen, buttonRef }: Props) {
  // attributes（role="button" など）は付けない。カードは article のままにし、キーボードではタイトルのボタンで詳細を開く
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: card.id, data: { card } })

  return (
    <article
      ref={setNodeRef}
      className={`${styles.card} ${isDragging ? styles.dragging : ''}`}
      {...listeners}
    >
      <p className={styles.text}>
        <button
          type="button"
          className={styles.open}
          aria-haspopup="dialog"
          ref={buttonRef}
          onClick={() => onOpen(card)}
        >
          {card.text}
        </button>
      </p>
      <CardBody card={card} today={today} />
    </article>
  )
}

/** ドラッグ中にポインターについて動く、カードの見た目だけの写し（押せない） */
export function CardPreview({ card, today }: Pick<Props, 'card' | 'today'>) {
  return (
    <article className={`${styles.card} ${styles.preview}`} aria-hidden="true">
      <p className={styles.text}>{card.text}</p>
      <CardBody card={card} today={today} />
    </article>
  )
}

/** タイトルの下の部分（詳細と、優先順位・期限の印） */
function CardBody({ card, today }: Pick<Props, 'card' | 'today'>) {
  return (
    <>
      {card.description && <p className={styles.description}>{card.description}</p>}
      <CardBadges priority={card.priority} due={card.due} repeat={card.repeat} today={today} />
    </>
  )
}
