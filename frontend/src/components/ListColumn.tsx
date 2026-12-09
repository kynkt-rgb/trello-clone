import { useDraggable, useDroppable } from '@dnd-kit/core'
import { Fragment } from 'react'
import type { SortKey } from '../board/sortCards'
import type { FocusTargetRefs } from '../hooks/useFocusTargets'
import type { BoardList, Card, CardInput } from '../types'
import { AddCardForm } from './AddCardForm'
import { CardItem } from './CardItem'
import styles from './ListColumn.module.css'
import { ListTitle } from './ListTitle'
import { SortMenu } from './SortMenu'

type Props = {
  list: BoardList
  /** このリストに入っているカード（上から順） */
  cards: Card[]
  /** 今日の日付（"2026-12-10" の形） */
  today: string
  /** フォーカスの戻り先として、カードのボタンと「×」に付ける ref */
  focusTargetRefs?: FocusTargetRefs
  /** カードを押したときに呼ぶ（詳細ダイアログを開く） */
  onOpenCard: (card: Card) => void
  /** ドラッグ中に、このリストへカードを落とそうとしているとき true（リストに色を付ける） */
  isDropTarget: boolean
  /** 青い線を出す位置（何枚目のカードの前か。カードの数なら一番下）。出さないときは null */
  dropLineIndex: number | null
  /** 「⇅」メニューで並べ方を選んだときに呼ぶ（UC-09 カードを並び替える） */
  onSortCards: (listId: number, key: SortKey) => void
  /** タイトルを書き換えて決定したときに呼ぶ（UC-06 リストの名前を変える） */
  onRenameList: (listId: number, name: string) => void
  /** タイトルの右の「×」を押したときに呼ぶ（UC-07 リストを削除する。確認ダイアログを出す） */
  onDeleteList: (list: BoardList) => void
  /** 一番下の「＋ カードを追加」で、タイトルを入れて決定したときに呼ぶ（UC-02）。失敗したら Error を投げる */
  onAddCard: (listId: number, card: CardInput) => Promise<void>
}

/**
 * リスト（列）1つ分。タイトルと、中のカードを上から並べる（docs/screens.md 2-2 No.2・No.3）。
 * リスト全体が、ドラッグしたカードを落とせる場所になる（カードが 0 枚でも落とせる）。
 * タイトルを押すと、名前を書き換えられる（No.3）。右端の「×」で、確認してからリストを消せる（No.4）。
 * タイトルの右の「⇅」から、カードを優先順位順・期限順に並べ直せる（No.10・No.11）。カードが 2 枚より少ないときは押せない。
 * 一番下の「＋ カードを追加」から、このリストの一番下にカードを作れる（No.7）。
 * タイトルの部分（タイトル・「⇅」・「×」の並び）をつかむと、リストごと左右に動かせる（No.2、UC-11）。
 * 5px 以上動かしたらドラッグを始めるので、少しも動かさずに離せば、ふつうのクリックになる。
 */
export function ListColumn({
  list,
  cards,
  today,
  focusTargetRefs,
  onOpenCard,
  isDropTarget,
  dropLineIndex,
  onSortCards,
  onRenameList,
  onDeleteList,
  onAddCard,
}: Props) {
  const { setNodeRef: setDropRef } = useDroppable({
    id: `list-${list.id}`,
    data: { listId: list.id },
  })
  // リストのドラッグ（UC-11）。つかめるのはタイトルの部分だけ（カードのドラッグとぶつからないように）
  const {
    setNodeRef: setDragRef,
    setActivatorNodeRef,
    listeners,
    isDragging,
  } = useDraggable({ id: `list-drag-${list.id}`, data: { list } })
  const dropLine = <div className={styles.dropLine} aria-hidden="true" />

  return (
    <section
      ref={(node) => {
        setDropRef(node)
        setDragRef(node)
      }}
      className={`${styles.list} ${isDropTarget ? styles.dropTarget : ''} ${isDragging ? styles.dragging : ''}`}
      aria-label={list.name}
      // ドラッグ中に、どのカード（どのリスト）の前に入るかを計算するとき、このリストを探す印
      data-list-id={list.id}
    >
      <div className={styles.header} ref={setActivatorNodeRef} {...listeners}>
        <ListTitle name={list.name} onRename={(name) => onRenameList(list.id, name)} />
        <SortMenu
          listName={list.name}
          disabled={cards.length < 2}
          onSort={(key) => onSortCards(list.id, key)}
        />
        <button
          type="button"
          className={styles.deleteButton}
          aria-label={`「${list.name}」を削除する`}
          title="リストを削除"
          aria-haspopup="dialog"
          ref={focusTargetRefs?.deleteListButton(list.id)}
          onClick={() => onDeleteList(list)}
        >
          ×
        </button>
      </div>
      <div className={styles.cards}>
        {cards.map((card, i) => (
          <Fragment key={card.id}>
            {dropLineIndex === i && dropLine}
            <CardItem
              card={card}
              today={today}
              onOpen={onOpenCard}
              buttonRef={focusTargetRefs?.cardButton(card.id)}
            />
          </Fragment>
        ))}
        {dropLineIndex === cards.length && dropLine}
      </div>
      <AddCardForm listName={list.name} onAdd={(card) => onAddCard(list.id, card)} />
    </section>
  )
}

/** リストをドラッグしている間、ポインターについて動くリストの写し（タイトルだけ。押せない） */
export function ListPreview({ list }: { list: BoardList }) {
  return (
    <div className={`${styles.list} ${styles.preview}`} aria-hidden="true">
      <div className={styles.header}>
        <h2 className={styles.title}>
          <span className={styles.previewTitle}>{list.name}</span>
        </h2>
      </div>
    </div>
  )
}
