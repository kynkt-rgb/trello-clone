import type { BoardList, Card } from '../types'

/**
 * カードを、入っているリストの id ごとに分ける。
 * API はカードを listId ごとに position の小さい順で返すので、ここでは並べ替えず、来た順のまま入れる。
 * カードが 0 枚のリストにも空の配列を用意しておく。
 */
export function groupCardsByList(lists: BoardList[], cards: Card[]): Map<number, Card[]> {
  const groups = new Map<number, Card[]>()
  for (const list of lists) {
    groups.set(list.id, [])
  }
  for (const card of cards) {
    groups.get(card.listId)?.push(card)
  }
  return groups
}
