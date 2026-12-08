import type { Card } from '../types'

/**
 * ドラッグ中に、カードを落とそうとしている場所。
 * index は、動かす前のそのリストの並び（動かしているカードも含む）で「何枚目の前に入れるか」（0 が一番上、カードの数なら一番下）。
 * 青い線は、この位置に出す。
 */
export type DropTarget = { listId: number; index: number }

/**
 * 落とす場所を、移動 API に送る位置（移すカードを抜いたあとの並びで数える）にする。
 * 落としても今の場所と変わらないときは null を返す（API を呼ばない）。
 *
 * @param listCards 落とす先のリストのカード（上から順。動かしているカードも含む）
 */
export function toMovePosition(card: Card, target: DropTarget, listCards: Card[]): number | null {
  if (card.listId !== target.listId) return target.index
  const from = listCards.findIndex((c) => c.id === card.id)
  // 同じリストの中で下へ動かすときは、自分が抜けた分だけ 1 つ上にずれる
  const position = target.index > from ? target.index - 1 : target.index
  return position === from ? null : position
}

/**
 * カードを、指定したリストの指定した位置（移すカードを抜いたあとの並びで数える）へ移したあとのカード一覧を作る。
 * サーバーの移動 API と同じく、移動元と移動先のリストの position を 0 から振り直す。
 * 保存が終わる前に画面を先に書き換えるために使う。
 *
 * @param cards ボードのすべてのカード（リストの中は上から順）
 */
export function moveCardLocally(
  cards: Card[],
  cardId: number,
  toListId: number,
  position: number,
): Card[] {
  const card = cards.find((c) => c.id === cardId)
  if (!card) return cards
  const fromListId = card.listId

  const renumber = (list: Card[], listId: number) =>
    list.map((c, i) => ({ ...c, listId, position: i }))

  const toCards = cards.filter((c) => c.listId === toListId && c.id !== cardId)
  toCards.splice(position, 0, card)
  const fromCards =
    fromListId === toListId ? [] : cards.filter((c) => c.listId === fromListId && c.id !== cardId)

  return [
    ...cards.filter((c) => c.listId !== fromListId && c.listId !== toListId),
    ...renumber(fromCards, fromListId),
    ...renumber(toCards, toListId),
  ]
}

/**
 * 移動元と移動先のリストのカードを、移動 API が返したカードで丸ごと置き換える。
 * ほかのリストのカードはそのままの順で残す。
 */
export function replaceListCards(cards: Card[], listIds: number[], moved: Card[]): Card[] {
  const changed = new Set(listIds)
  return [...cards.filter((c) => !changed.has(c.listId)), ...moved]
}

/**
 * カードを消したあとのカード一覧を作る。
 * サーバーの削除 API と同じく、消したカードがあったリストの残りのカードの position を 0 から振り直す。
 * ほかのリストのカードは、そのままの順で残す。
 *
 * @param cards ボードのすべてのカード（リストの中は上から順）
 */
export function removeCardLocally(cards: Card[], cardId: number): Card[] {
  const card = cards.find((c) => c.id === cardId)
  if (!card) return cards
  let position = 0
  return cards
    .filter((c) => c.id !== cardId)
    .map((c) => (c.listId === card.listId ? { ...c, position: position++ } : c))
}
