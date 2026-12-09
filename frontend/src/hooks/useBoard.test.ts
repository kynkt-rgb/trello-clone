import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchBoard } from '../api/board'
import { deleteCard, moveCard, reorderCards } from '../api/cards'
import { deleteList, reorderLists, updateList } from '../api/lists'
import type { Board, Card } from '../types'
import { useBoard } from './useBoard'

vi.mock('../api/board')
vi.mock('../api/cards')
vi.mock('../api/lists')

function card(
  id: number,
  listId: number,
  position: number,
  priority: Card['priority'] = null,
): Card {
  return {
    id,
    text: `カード${id}`,
    description: null,
    listId,
    position,
    priority,
    due: null,
    repeat: false,
  }
}

const board: Board = {
  lists: [
    { id: 1, name: 'やること', position: 0 },
    { id: 2, name: '作業中', position: 1 },
  ],
  cards: [card(1, 1, 0, 'low'), card(2, 1, 1, 'high'), card(3, 2, 0)],
}

/** 読み込みが終わるまで待って、フックの結果を返す */
async function renderLoaded() {
  const hook = renderHook(() => useBoard())
  await waitFor(() => expect(hook.result.current.state.status).toBe('success'))
  return hook
}

function boardOf(hook: Awaited<ReturnType<typeof renderLoaded>>): Board {
  const { state } = hook.result.current
  if (state.status !== 'success') throw new Error('読み込めていない')
  return state.board
}

describe('useBoard', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(fetchBoard).mockResolvedValue(board)
  })

  it('はじめは読み込み中で、読み込めたらボードを持つ', async () => {
    const hook = renderHook(() => useBoard())
    expect(hook.result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => expect(hook.result.current.state).toEqual({ status: 'success', board }))
  })

  it('読み込めなかったら、エラーのメッセージを持つ。reload で読み込み直す', async () => {
    vi.mocked(fetchBoard).mockRejectedValueOnce(new Error('つながりません'))
    const hook = renderHook(() => useBoard())
    await waitFor(() =>
      expect(hook.result.current.state).toEqual({ status: 'error', message: 'つながりません' }),
    )

    act(() => hook.result.current.reload())
    expect(hook.result.current.state).toEqual({ status: 'loading' })
    await waitFor(() => expect(hook.result.current.state.status).toBe('success'))
  })

  it('並び替えは、先に画面を書き換えてから保存し、サーバーの並びにそろえる', async () => {
    const hook = await renderLoaded()
    let resolveSave: (cards: Card[]) => void = () => {}
    vi.mocked(reorderCards).mockReturnValue(new Promise((resolve) => (resolveSave = resolve)))

    let saving: Promise<void> = Promise.resolve()
    act(() => {
      saving = hook.result.current.sortListCards(1, 'priority')
    })
    // 保存が終わる前に、高 → 低 に並んでいる
    expect(
      boardOf(hook)
        .cards.filter((c) => c.listId === 1)
        .map((c) => c.id),
    ).toEqual([2, 1])
    expect(reorderCards).toHaveBeenCalledWith(1, [2, 1])

    await act(async () => {
      resolveSave([card(2, 1, 0, 'high'), card(1, 1, 1, 'low')])
      await saving
    })
    expect(
      boardOf(hook)
        .cards.filter((c) => c.listId === 1)
        .map((c) => c.position),
    ).toEqual([0, 1])
  })

  it('並べ直しても順番が変わらないときは、何も送らない', async () => {
    const hook = await renderLoaded()
    await act(() => hook.result.current.sortListCards(2, 'priority'))
    expect(reorderCards).not.toHaveBeenCalled()
  })

  it('ドラッグの保存に失敗したら、メッセージを出してボードを読み込み直す', async () => {
    const hook = await renderLoaded()
    vi.mocked(moveCard).mockRejectedValue(new Error('カードを移動できませんでした。'))

    await act(() => hook.result.current.moveCardByDrag(board.cards[0], 2, 0))

    expect(hook.result.current.notice).toBe(
      'カードを移動できませんでした。 ボードを読み込み直しました。',
    )
    await waitFor(() => expect(boardOf(hook)).toEqual(board))
    expect(fetchBoard).toHaveBeenCalledTimes(2)

    act(() => hook.result.current.dismissNotice())
    expect(hook.result.current.notice).toBeNull()
  })

  it('リストの名前の保存に失敗したら、メッセージを出してボードを読み込み直す', async () => {
    const hook = await renderLoaded()
    vi.mocked(updateList).mockRejectedValue(new Error('保存できませんでした。'))

    await act(() => hook.result.current.renameList(1, '新しい名前'))

    expect(hook.result.current.notice).toBe('保存できませんでした。 ボードを読み込み直しました。')
    await waitFor(() => expect(boardOf(hook).lists[0].name).toBe('やること'))
  })

  it('リストのドラッグは、先に画面を並べ替えてから保存し、サーバーの並びにそろえる', async () => {
    const hook = await renderLoaded()
    let resolveSave: (lists: Board['lists']) => void = () => {}
    vi.mocked(reorderLists).mockReturnValue(new Promise((resolve) => (resolveSave = resolve)))

    let saving: Promise<void> = Promise.resolve()
    act(() => {
      saving = hook.result.current.moveListByDrag(2, 0)
    })
    // 保存が終わる前に、並べ替わっている
    expect(boardOf(hook).lists).toEqual([
      { id: 2, name: '作業中', position: 0 },
      { id: 1, name: 'やること', position: 1 },
    ])
    expect(reorderLists).toHaveBeenCalledWith([2, 1])

    await act(async () => {
      resolveSave([
        { id: 2, name: '作業中（サーバー）', position: 0 },
        { id: 1, name: 'やること', position: 1 },
      ])
      await saving
    })
    expect(boardOf(hook).lists[0].name).toBe('作業中（サーバー）')
    // カードはそのまま
    expect(boardOf(hook).cards).toEqual(board.cards)
  })

  it('リストの並べ替えの保存に失敗したら、メッセージを出してボードを読み込み直す', async () => {
    const hook = await renderLoaded()
    vi.mocked(reorderLists).mockRejectedValue(new Error('リストを並べ替えられませんでした。'))

    await act(() => hook.result.current.moveListByDrag(2, 0))

    expect(hook.result.current.notice).toBe(
      'リストを並べ替えられませんでした。 ボードを読み込み直しました。',
    )
    await waitFor(() => expect(boardOf(hook).lists.map((l) => l.id)).toEqual([1, 2]))
  })

  it('リストを消したら、中のカードも消し、残りのリストを左に詰める', async () => {
    const hook = await renderLoaded()
    vi.mocked(deleteList).mockResolvedValue()

    await act(() => hook.result.current.removeList(1))

    expect(boardOf(hook)).toEqual({
      lists: [{ id: 2, name: '作業中', position: 0 }],
      cards: [card(3, 2, 0)],
    })
  })

  it('カードを消せなかったら Error を投げ、ボードはそのまま', async () => {
    const hook = await renderLoaded()
    vi.mocked(deleteCard).mockRejectedValue(new Error('削除できませんでした。'))

    await act(async () => {
      await expect(hook.result.current.removeCard(1)).rejects.toThrow('削除できませんでした。')
    })
    expect(boardOf(hook)).toEqual(board)
  })
})
