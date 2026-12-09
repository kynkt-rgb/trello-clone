import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type Announcements,
  type DragStartEvent,
} from '@dnd-kit/core'
import { Fragment, useState } from 'react'
import { toDateString } from '../board/cardBadges'
import { groupCardsByList } from '../board/groupCards'
import { toMovePosition, type DropTarget } from '../board/moveCards'
import { toListMovePosition } from '../board/moveLists'
import type { SortKey } from '../board/sortCards'
import type { FocusTargetRefs } from '../hooks/useFocusTargets'
import type { Board as BoardData, BoardList, Card, CardInput } from '../types'
import { AddListForm } from './AddListForm'
import styles from './Board.module.css'
import { CardPreview } from './CardItem'
import { ListColumn, ListPreview } from './ListColumn'

type Props = {
  board: BoardData
  /** ダイアログを閉じたあとのフォーカスの戻り先として、カードのボタン・リストの「×」・「＋ リストを追加」に付ける ref */
  focusTargetRefs?: FocusTargetRefs
  /** カードを押したときに呼ぶ（詳細ダイアログを開く） */
  onOpenCard: (card: Card) => void
  /**
   * カードをドラッグ＆ドロップで動かしたときに呼ぶ（UC-04 カードを移動する）。
   * position は、移すカードを抜いたあとの移動先のリストの並びで数える。今の場所と変わらないときは呼ばない。
   */
  onMoveCard: (card: Card, listId: number, position: number) => void
  /**
   * リストをドラッグ＆ドロップで動かしたときに呼ぶ（UC-11 リストを並べ替える）。
   * position は、移したあとの左からの位置（0 から数える）。今の場所と変わらないときは呼ばない。
   */
  onMoveList: (listId: number, position: number) => void
  /** リストの「⇅」メニューで並べ方を選んだときに呼ぶ（UC-09 カードを並び替える） */
  onSortCards: (listId: number, key: SortKey) => void
  /** 「＋ リストを追加」で名前を入れて「追加」を押したときに呼ぶ（UC-05）。失敗したら Error を投げる */
  onAddList: (name: string) => Promise<void>
  /** リストのタイトルを書き換えて決定したときに呼ぶ（UC-06） */
  onRenameList: (listId: number, name: string) => void
  /** リストの「×」を押したときに呼ぶ（UC-07） */
  onDeleteList: (list: BoardList) => void
  /** リストの「＋ カードを追加」でタイトルを入れて決定したときに呼ぶ（UC-02）。失敗したら Error を投げる */
  onAddCard: (listId: number, card: CardInput) => Promise<void>
}

/**
 * ボード全体。リスト（列）を左から position の順に横に並べる（docs/screens.md 2-1）。
 * API がリストを position の順で返すので、並べ替えずにそのまま出す。一番右に「＋ リストを追加」を置く（UC-05）。
 *
 * カードは、つかんで別のリストや同じリストの別の位置へ動かせる（docs/screens.md 2-2 No.5、UC-04）。
 * - 5px 以上動かしたらドラッグを始める。それより少なければ、ふつうのクリック（詳細を開く）になる
 * - 落とせるのはリストの上だけ。リストの外で離したら、元の場所に戻る
 * - どのカードの前に入るかは、ポインターの高さと、そのリストのカードの真ん中の高さを比べて決める
 *
 * リストも、タイトルの部分をつかんで左右に動かせる（docs/screens.md 2-2 No.2、UC-11）。
 * - どのリストの前に入るかは、ポインターの横の位置と、各リストの真ん中の横の位置を比べて決める（ボードのどこで離してもよい）
 * - 入る位置に青い縦線を出す。落としても場所が変わらないときは出さない
 */
export function Board({
  board,
  focusTargetRefs,
  onOpenCard,
  onMoveCard,
  onMoveList,
  onSortCards,
  onAddList,
  onRenameList,
  onDeleteList,
  onAddCard,
}: Props) {
  const cardsByList = groupCardsByList(board.lists, board.cards)
  // 期限の印（今日・過ぎています）の判定に使う今日の日付。すべてのカードで同じ日付を使う
  const today = toDateString(new Date())

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  // つかんでいるカードと、落とそうとしている場所
  const [activeCard, setActiveCard] = useState<Card | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null)
  // つかんでいるリストと、何番目のリストの前に入るか（UC-11）
  const [activeList, setActiveList] = useState<BoardList | null>(null)
  const [listDropIndex, setListDropIndex] = useState<number | null>(null)
  // つかんだリストの高さ。入る位置に出す枠を同じ高さにする
  const [activeListHeight, setActiveListHeight] = useState(0)

  function handleDragStart(event: DragStartEvent) {
    const list = event.active.data.current?.list as BoardList | undefined
    if (list) {
      setActiveList(list)
      setActiveListHeight(listHeightOf(list.id))
      return
    }
    setActiveCard((event.active.data.current?.card as Card | undefined) ?? null)
  }

  function handleDragMove(event: DragMoveEvent) {
    if (activeList) {
      const index = listDropIndexOf(event)
      setListDropIndex((prev) => (prev === index ? prev : index))
      return
    }
    const next = dropTargetOf(event)
    // 場所が変わったときだけ書き換える（ポインターが動くたびに描き直さない）
    setDropTarget((prev) =>
      prev?.listId === next?.listId && prev?.index === next?.index ? prev : next,
    )
  }

  function handleDragEnd(event: DragEndEvent) {
    if (activeList) {
      const position = toListMovePosition(board.lists, activeList.id, listDropIndexOf(event))
      if (position !== null) onMoveList(activeList.id, position)
      resetDrag()
      return
    }
    const target = dropTargetOf(event)
    if (activeCard && target) {
      const position = toMovePosition(activeCard, target, cardsByList.get(target.listId) ?? [])
      if (position !== null) onMoveCard(activeCard, target.listId, position)
    }
    resetDrag()
  }

  function resetDrag() {
    setActiveCard(null)
    setDropTarget(null)
    setActiveList(null)
    setListDropIndex(null)
  }

  /** 青い線を出す位置。落としても今の場所と変わらないときは出さない */
  function dropLineIndexOf(listId: number): number | null {
    if (!activeCard || dropTarget?.listId !== listId) return null
    const position = toMovePosition(activeCard, dropTarget, cardsByList.get(listId) ?? [])
    return position === null ? null : dropTarget.index
  }

  /** リストの白い枠を出す位置。落としても今の場所と変わらないときは出さない */
  const listLineIndex =
    activeList &&
    listDropIndex !== null &&
    toListMovePosition(board.lists, activeList.id, listDropIndex) !== null
      ? listDropIndex
      : null
  const listDropSlot = (
    <div className={styles.listDropSlot} style={{ height: activeListHeight }} aria-hidden="true" />
  )

  // 画面読み上げソフトに伝える文（dnd-kit のままだと英語で id を読むので、カードとリストの名前で日本語にする）
  const listName = (listId: unknown) => board.lists.find((l) => l.id === listId)?.name ?? ''
  const cardText = (data: Record<string, unknown> | undefined) =>
    (data?.card as Card | undefined)?.text ?? ''
  const draggedList = (data: Record<string, unknown> | undefined) =>
    (data?.list as BoardList | undefined)?.name
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      const list = draggedList(active.data.current)
      if (list !== undefined) return `リスト「${list}」をつかみました。`
      return `「${cardText(active.data.current)}」をつかみました。`
    },
    onDragOver: ({ active, over }) => {
      const list = draggedList(active.data.current)
      if (list !== undefined) return `リスト「${list}」を動かしています。`
      return over
        ? `「${cardText(active.data.current)}」は「${listName(over.data.current?.listId)}」の上にあります。`
        : `「${cardText(active.data.current)}」はリストの外にあります。`
    },
    onDragEnd: ({ active, over }) => {
      const list = draggedList(active.data.current)
      if (list !== undefined) return `リスト「${list}」を置きました。`
      return over
        ? `「${cardText(active.data.current)}」を「${listName(over.data.current?.listId)}」に置きました。`
        : `「${cardText(active.data.current)}」を元の場所に戻しました。`
    },
    onDragCancel: ({ active }) => {
      const list = draggedList(active.data.current)
      if (list !== undefined) return `リスト「${list}」を元の場所に戻しました。`
      return `「${cardText(active.data.current)}」を元の場所に戻しました。`
    },
  }

  return (
    <DndContext
      sensors={sensors}
      accessibility={{ announcements }}
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={resetDrag}
    >
      <main className={styles.board}>
        {board.lists.map((list, i) => (
          <Fragment key={list.id}>
            {listLineIndex === i && listDropSlot}
            <ListColumn
              list={list}
              cards={cardsByList.get(list.id) ?? []}
              today={today}
              focusTargetRefs={focusTargetRefs}
              onOpenCard={onOpenCard}
              isDropTarget={activeCard !== null && dropTarget?.listId === list.id}
              dropLineIndex={dropLineIndexOf(list.id)}
              onSortCards={onSortCards}
              onRenameList={onRenameList}
              onDeleteList={onDeleteList}
              onAddCard={onAddCard}
            />
          </Fragment>
        ))}
        {listLineIndex === board.lists.length && listDropSlot}
        <AddListForm onAdd={onAddList} buttonRef={focusTargetRefs?.addListButton} />
      </main>
      <DragOverlay>
        {activeCard && <CardPreview card={activeCard} today={today} />}
        {activeList && <ListPreview list={activeList} />}
      </DragOverlay>
    </DndContext>
  )
}

/**
 * ポインターの下にあるリストと、その中のどのカードの前に入るか。リストの外なら null。
 * 何枚目の前に入るかは、ポインターより真ん中が上にあるカードの数（動かしているカード自身も数える）。
 */
function dropTargetOf(event: DragMoveEvent | DragEndEvent): DropTarget | null {
  const listId = event.over?.data.current?.listId as number | undefined
  if (listId === undefined) return null

  const start = event.activatorEvent as PointerEvent
  const pointerY = start.clientY + event.delta.y
  const cards = document.querySelectorAll(`[data-list-id="${listId}"] article`)
  let index = 0
  cards.forEach((card) => {
    const rect = card.getBoundingClientRect()
    if (rect.top + rect.height / 2 < pointerY) index++
  })
  return { listId, index }
}

/**
 * リストをドラッグしているとき、何番目のリストの前に入るか（UC-11）。
 * ポインターより真ん中が左にあるリストの数（動かしているリスト自身も数える）。ボードのどこで離してもよい。
 */
function listDropIndexOf(event: DragMoveEvent | DragEndEvent): number {
  const start = event.activatorEvent as PointerEvent
  const pointerX = start.clientX + event.delta.x
  let index = 0
  document.querySelectorAll('[data-list-id]').forEach((list) => {
    const rect = list.getBoundingClientRect()
    if (rect.left + rect.width / 2 < pointerX) index++
  })
  return index
}

/** 画面に出ているリストの高さ。ドラッグを始めたときに測り、入る位置の枠を同じ高さにする */
function listHeightOf(listId: number): number {
  return document.querySelector(`[data-list-id="${listId}"]`)?.getBoundingClientRect().height ?? 0
}
