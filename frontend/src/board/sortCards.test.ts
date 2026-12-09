import { describe, expect, it } from 'vitest'
import type { Card, Priority } from '../types'
import { sortCards } from './sortCards'

function card(id: number, priority: Priority | null, due: string | null): Card {
  return {
    id,
    text: `カード${id}`,
    description: null,
    listId: 1,
    position: id,
    priority,
    due,
    repeat: false,
  }
}

const ids = (cards: Card[]) => cards.map((c) => c.id)

describe('sortCards（優先順位順）', () => {
  it('高 → 中 → 低 → なし の順に並べる', () => {
    const cards = [
      card(1, null, null),
      card(2, 'low', null),
      card(3, 'high', null),
      card(4, 'medium', null),
    ]
    expect(ids(sortCards(cards, 'priority'))).toEqual([3, 4, 2, 1])
  })

  it('同じ優先順位なら期限が近い順（期限なしは後ろ）', () => {
    const cards = [
      card(1, 'high', null),
      card(2, 'high', '2026-12-20'),
      card(3, 'high', '2026-12-05'),
    ]
    expect(ids(sortCards(cards, 'priority'))).toEqual([3, 2, 1])
  })

  it('優先順位も期限も同じなら、元の順番のまま', () => {
    const cards = [
      card(1, 'low', '2026-12-05'),
      card(2, null, null),
      card(3, 'low', '2026-12-05'),
      card(4, null, null),
    ]
    expect(ids(sortCards(cards, 'priority'))).toEqual([1, 3, 2, 4])
  })

  it('元の配列は変えない', () => {
    const cards = [card(1, null, null), card(2, 'high', null)]
    sortCards(cards, 'priority')
    expect(ids(cards)).toEqual([1, 2])
  })
})

describe('sortCards（期限順）', () => {
  it('期限が近い順で、期限なしは一番下', () => {
    const cards = [
      card(1, null, null),
      card(2, null, '2026-12-10'),
      card(3, null, '2026-12-01'),
      card(4, null, '2027-01-05'),
    ]
    expect(ids(sortCards(cards, 'due'))).toEqual([3, 2, 4, 1])
  })

  it('同じ期限なら優先順位が高い順（なしは後ろ）', () => {
    const cards = [
      card(1, null, '2026-12-10'),
      card(2, 'low', '2026-12-10'),
      card(3, 'high', '2026-12-10'),
    ]
    expect(ids(sortCards(cards, 'due'))).toEqual([3, 2, 1])
  })

  it('期限も優先順位も同じなら、元の順番のまま', () => {
    const cards = [card(1, null, null), card(2, 'high', null), card(3, null, null)]
    expect(ids(sortCards(cards, 'due'))).toEqual([2, 1, 3])
  })
})
