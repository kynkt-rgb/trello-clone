import type { BoardList } from '../types'

/**
 * リストを落とした場所から、移したあとの位置（左から何番目か。0 から数える）を求める（UC-11）。
 * dropIndex は、何番目のリストの前に入るか（動かしているリスト自身も数える。リストの数なら一番右）。
 * 落としても今の場所と変わらないときは null。
 */
export function toListMovePosition(
  lists: BoardList[],
  listId: number,
  dropIndex: number,
): number | null {
  const from = lists.findIndex((list) => list.id === listId)
  if (from === -1) return null
  // 自分より右に落としたときは、自分を抜いた分だけ 1 つ左にずれる
  const position = dropIndex > from ? dropIndex - 1 : dropIndex
  return position === from ? null : position
}

/** リストを position の場所へ移し、左から 0 から番号を振り直した新しい配列を返す（元の配列は変えない） */
export function moveListLocally(lists: BoardList[], listId: number, position: number): BoardList[] {
  const moving = lists.find((list) => list.id === listId)
  if (!moving) return lists
  const rest = lists.filter((list) => list.id !== listId)
  rest.splice(position, 0, moving)
  return rest.map((list, i) => ({ ...list, position: i }))
}
