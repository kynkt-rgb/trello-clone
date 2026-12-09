import { describe, expect, it } from 'vitest'
import type { Card } from '../types'
import { moveCardLocally, removeCardLocally, replaceListCards, toMovePosition } from './moveCards'

function card(id: number, listId: number, position: number): Card {
  return {
    id,
    text: `カード${id}`,
    description: null,
    listId,
    position,
    priority: null,
    due: null,
    repeat: false,
  }
}

// リスト 1 = 1, 2, 3 / リスト 2 = 4, 5 / リスト 3 = なし
const cards = [card(1, 1, 0), card(2, 1, 1), card(3, 1, 2), card(4, 2, 0), card(5, 2, 1)]
const list1 = cards.slice(0, 3)
const list2 = cards.slice(3)

/** リストごとに [id, position] を出す */
function layout(result: Card[], listId: number) {
  return result.filter((c) => c.listId === listId).map((c) => [c.id, c.position])
}

describe('toMovePosition', () => {
  it('別のリストへは、落とした位置をそのまま使う', () => {
    expect(toMovePosition(cards[0], { listId: 2, index: 0 }, list2)).toBe(0)
    expect(toMovePosition(cards[0], { listId: 2, index: 2 }, list2)).toBe(2)
    expect(toMovePosition(cards[0], { listId: 3, index: 0 }, [])).toBe(0)
  })

  it('同じリストで上へ動かすときは、落とした位置をそのまま使う', () => {
    expect(toMovePosition(cards[2], { listId: 1, index: 0 }, list1)).toBe(0)
  })

  it('同じリストで下へ動かすときは、自分が抜けた分 1 つ引く', () => {
    // カード 1 を「カード 3 の後ろ（index 3）」へ → 抜いたあとの並び [2, 3] の 2 番目
    expect(toMovePosition(cards[0], { listId: 1, index: 3 }, list1)).toBe(2)
    expect(toMovePosition(cards[0], { listId: 1, index: 2 }, list1)).toBe(1)
  })

  it('今の場所の上下に落としても変わらないときは null', () => {
    expect(toMovePosition(cards[1], { listId: 1, index: 1 }, list1)).toBeNull()
    expect(toMovePosition(cards[1], { listId: 1, index: 2 }, list1)).toBeNull()
  })
})

describe('moveCardLocally', () => {
  it('別のリストの途中へ移し、両方のリストの position を振り直す', () => {
    const result = moveCardLocally(cards, 2, 2, 1)
    expect(layout(result, 1)).toEqual([
      [1, 0],
      [3, 1],
    ])
    expect(layout(result, 2)).toEqual([
      [4, 0],
      [2, 1],
      [5, 2],
    ])
  })

  it('空のリストへ移す', () => {
    const result = moveCardLocally(cards, 4, 3, 0)
    expect(layout(result, 2)).toEqual([[5, 0]])
    expect(layout(result, 3)).toEqual([[4, 0]])
  })

  it('同じリストの中で入れ替える', () => {
    expect(layout(moveCardLocally(cards, 1, 1, 2), 1)).toEqual([
      [2, 0],
      [3, 1],
      [1, 2],
    ])
    expect(layout(moveCardLocally(cards, 3, 1, 0), 1)).toEqual([
      [3, 0],
      [1, 1],
      [2, 2],
    ])
  })

  it('ほかのリストのカードはそのまま残す', () => {
    const result = moveCardLocally(cards, 1, 1, 2)
    expect(layout(result, 2)).toEqual([
      [4, 0],
      [5, 1],
    ])
  })

  it('ないカードなら何も変えない', () => {
    expect(moveCardLocally(cards, 99, 1, 0)).toBe(cards)
  })
})

describe('replaceListCards', () => {
  it('指定したリストのカードを入れ替え、ほかはそのまま残す', () => {
    const moved = [card(4, 2, 0), card(1, 2, 1), card(5, 2, 2)]
    const result = replaceListCards(cards, [1, 2], [card(2, 1, 0), card(3, 1, 1), ...moved])
    expect(layout(result, 1)).toEqual([
      [2, 0],
      [3, 1],
    ])
    expect(layout(result, 2)).toEqual([
      [4, 0],
      [1, 1],
      [5, 2],
    ])
  })
})

describe('removeCardLocally', () => {
  it('カードを抜き、同じリストの残りのカードを上に詰める', () => {
    const result = removeCardLocally(cards, 1)
    expect(layout(result, 1)).toEqual([
      [2, 0],
      [3, 1],
    ])
  })

  it('ほかのリストのカードは変えない', () => {
    const result = removeCardLocally(cards, 2)
    expect(layout(result, 1)).toEqual([
      [1, 0],
      [3, 1],
    ])
    expect(layout(result, 2)).toEqual([
      [4, 0],
      [5, 1],
    ])
  })

  it('リストの最後の 1 枚を消すと、そのリストは空になる', () => {
    const result = removeCardLocally(removeCardLocally(cards, 4), 5)
    expect(layout(result, 2)).toEqual([])
    expect(result).toHaveLength(3)
  })

  it('ないカードの id なら、そのまま返す', () => {
    expect(removeCardLocally(cards, 99)).toBe(cards)
  })
})
