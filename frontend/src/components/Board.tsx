import { toDateString } from '../board/cardBadges'
import { groupCardsByList } from '../board/groupCards'
import type { Board as BoardData, Card } from '../types'
import styles from './Board.module.css'
import { ListColumn } from './ListColumn'

type Props = {
  board: BoardData
  /** カードを押したときに呼ぶ（詳細ダイアログを開く） */
  onOpenCard: (card: Card, opener: HTMLButtonElement) => void
}

/**
 * ボード全体。リスト（列）を左から position の順に横に並べる（docs/screens.md 2-1）。
 * API がリストを position の順で返すので、並べ替えずにそのまま出す。
 */
export function Board({ board, onOpenCard }: Props) {
  const cardsByList = groupCardsByList(board.lists, board.cards)
  // 期限の印（今日・過ぎています）の判定に使う今日の日付。すべてのカードで同じ日付を使う
  const today = toDateString(new Date())

  return (
    <main className={styles.board}>
      {board.lists.map((list) => (
        <ListColumn
          key={list.id}
          list={list}
          cards={cardsByList.get(list.id) ?? []}
          today={today}
          onOpenCard={onOpenCard}
        />
      ))}
    </main>
  )
}
