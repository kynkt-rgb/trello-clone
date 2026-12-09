import { describe, expect, it } from 'vitest'
import type { BoardList, Card } from '../types'
import { groupCardsByList } from './groupCards'

const lists: BoardList[] = [
  { id: 1, name: 'やること', position: 0 },
  { id: 2, name: '作業中', position: 1 },
  { id: 3, name: '完了', position: 2 },
]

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

describe('groupCardsByList', () => {
  it('カードをリストの id ごとに分け、来た順を保つ', () => {
    const cards = [card(5, 1, 0), card(2, 1, 1), card(9, 2, 0)]

    const groups = groupCardsByList(lists, cards)

    expect(groups.get(1)?.map((c) => c.id)).toEqual([5, 2])
    expect(groups.get(2)?.map((c) => c.id)).toEqual([9])
  })

  it('カードが 0 枚のリストには空の配列を用意する', () => {
    const groups = groupCardsByList(lists, [card(1, 1, 0)])

    expect(groups.get(3)).toEqual([])
  })

  it('どのリストにも入らないカードは無視する', () => {
    const groups = groupCardsByList(lists, [card(1, 99, 0)])

    expect([...groups.values()].flat()).toEqual([])
  })
})
