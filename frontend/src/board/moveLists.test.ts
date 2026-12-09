import { describe, expect, it } from 'vitest'
import type { BoardList } from '../types'
import { moveListLocally, toListMovePosition } from './moveLists'

const lists: BoardList[] = [
  { id: 1, name: 'やること', position: 0 },
  { id: 2, name: '作業中', position: 1 },
  { id: 3, name: '完了', position: 2 },
]

describe('toListMovePosition', () => {
  it('左へ移すときは、落とした場所がそのまま位置になる', () => {
    expect(toListMovePosition(lists, 3, 0)).toBe(0)
    expect(toListMovePosition(lists, 3, 1)).toBe(1)
  })

  it('右へ移すときは、自分を抜いた分だけ 1 つ左にずれる', () => {
    expect(toListMovePosition(lists, 1, 3)).toBe(2)
    expect(toListMovePosition(lists, 1, 2)).toBe(1)
  })

  it('今の場所と変わらないとき（自分の前か後ろ）は null', () => {
    expect(toListMovePosition(lists, 2, 1)).toBeNull()
    expect(toListMovePosition(lists, 2, 2)).toBeNull()
  })

  it('ないリストは null', () => {
    expect(toListMovePosition(lists, 99, 0)).toBeNull()
  })
})

describe('moveListLocally', () => {
  it('リストを移して、position を左から振り直す', () => {
    expect(moveListLocally(lists, 3, 0)).toEqual([
      { id: 3, name: '完了', position: 0 },
      { id: 1, name: 'やること', position: 1 },
      { id: 2, name: '作業中', position: 2 },
    ])
    expect(moveListLocally(lists, 1, 2).map((l) => l.id)).toEqual([2, 3, 1])
  })

  it('元の配列は変えない', () => {
    moveListLocally(lists, 3, 0)
    expect(lists.map((l) => l.id)).toEqual([1, 2, 3])
  })
})
