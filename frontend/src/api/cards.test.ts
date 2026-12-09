import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Card, CardInput } from '../types'
import { createCard, deleteCard, moveCard, reorderCards, updateCard } from './cards'

function mockFetch(impl: () => Promise<Response>) {
  const fetchMock = vi.fn(impl)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const input: CardInput = {
  text: '牛乳を買う',
  description: '低脂肪のもの',
  priority: 'high',
  due: '2026-12-24',
  repeat: false,
}

describe('createCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('POST /api/lists/{listId}/cards に JSON で送り、保存されたカードを返す', async () => {
    const saved: Card = { id: 7, listId: 2, position: 3, ...input }
    const fetchMock = mockFetch(async () => Response.json(saved, { status: 201 }))

    await expect(createCard(2, input)).resolves.toEqual(saved)
    expect(fetchMock).toHaveBeenCalledWith('/api/lists/2/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  })

  it('サーバーが { message } を返したら、そのメッセージで失敗する', async () => {
    mockFetch(async () =>
      Response.json({ message: '指定したリストが見つかりません' }, { status: 404 }),
    )

    await expect(createCard(99, input)).rejects.toThrow('指定したリストが見つかりません')
  })

  it('本文が JSON でないエラーなら、ステータスコード入りのメッセージで失敗する', async () => {
    mockFetch(async () => new Response('', { status: 502 }))

    await expect(createCard(1, input)).rejects.toThrow(
      'カードを登録できませんでした（エラー 502）。',
    )
  })

  it('サーバーにつながらないときは、バックエンドの起動を促すメッセージで失敗する', async () => {
    mockFetch(async () => {
      throw new TypeError('Failed to fetch')
    })

    await expect(createCard(1, input)).rejects.toThrow('サーバーにつながりませんでした。')
  })
})

describe('updateCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('PATCH /api/cards/{id} に JSON で送り、保存されたカードを返す', async () => {
    const saved: Card = { id: 2, listId: 1, position: 1, ...input }
    const fetchMock = mockFetch(async () => Response.json(saved))

    await expect(updateCard(2, input)).resolves.toEqual(saved)
    expect(fetchMock).toHaveBeenCalledWith('/api/cards/2', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  })

  it('サーバーが { message } を返したら、そのメッセージで失敗する', async () => {
    mockFetch(async () =>
      Response.json({ message: '指定したカードが見つかりません' }, { status: 404 }),
    )

    await expect(updateCard(99, input)).rejects.toThrow('指定したカードが見つかりません')
  })

  it('本文が JSON でないエラーなら、ステータスコード入りのメッセージで失敗する', async () => {
    mockFetch(async () => new Response('', { status: 502 }))

    await expect(updateCard(2, input)).rejects.toThrow(
      'カードを保存できませんでした（エラー 502）。',
    )
  })
})

describe('moveCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('PUT /api/cards/{id}/move に移動先を送り、返ってきたカードの一覧を返す', async () => {
    const cards: Card[] = [{ id: 2, listId: 3, position: 0, ...input }]
    const fetchMock = mockFetch(async () => Response.json({ cards }))

    await expect(moveCard(2, 3, 0)).resolves.toEqual(cards)
    expect(fetchMock).toHaveBeenCalledWith('/api/cards/2/move', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listId: 3, position: 0 }),
    })
  })

  it('サーバーが { message } を返したら、そのメッセージで失敗する', async () => {
    mockFetch(async () =>
      Response.json(
        { message: '移動先の位置が正しくありません（0〜2 にしてください）' },
        { status: 400 },
      ),
    )

    await expect(moveCard(2, 3, 9)).rejects.toThrow('移動先の位置が正しくありません')
  })

  it('本文が JSON でないエラーなら、ステータスコード入りのメッセージで失敗する', async () => {
    mockFetch(async () => new Response('', { status: 502 }))

    await expect(moveCard(2, 3, 0)).rejects.toThrow('カードを移動できませんでした（エラー 502）。')
  })
})

describe('deleteCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('DELETE /api/cards/{id} を送る', async () => {
    const fetchMock = mockFetch(async () => new Response(null, { status: 204 }))

    await expect(deleteCard(2)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/cards/2', { method: 'DELETE' })
  })

  it('サーバーが { message } を返したら、そのメッセージで失敗する', async () => {
    mockFetch(async () =>
      Response.json({ message: '指定したカードが見つかりません' }, { status: 404 }),
    )

    await expect(deleteCard(999)).rejects.toThrow('指定したカードが見つかりません')
  })

  it('本文が JSON でないエラーなら、ステータスコード入りのメッセージで失敗する', async () => {
    mockFetch(async () => new Response('', { status: 502 }))

    await expect(deleteCard(2)).rejects.toThrow('カードを削除できませんでした（エラー 502）。')
  })
})

describe('reorderCards', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('PUT /api/lists/{listId}/card-order に id の順を送り、返ってきたカードの一覧を返す', async () => {
    const cards: Card[] = [{ id: 2, listId: 1, position: 0, ...input }]
    const fetchMock = mockFetch(async () => Response.json({ cards }))

    await expect(reorderCards(1, [2])).resolves.toEqual(cards)
    expect(fetchMock).toHaveBeenCalledWith('/api/lists/1/card-order', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cardIds: [2] }),
    })
  })

  it('サーバーが { message } を返したら、そのメッセージで失敗する', async () => {
    mockFetch(async () =>
      Response.json({ message: '同じカードが 2 回以上入っています' }, { status: 400 }),
    )

    await expect(reorderCards(1, [2, 2])).rejects.toThrow('同じカードが 2 回以上入っています')
  })

  it('本文が JSON でないエラーなら、ステータスコード入りのメッセージで失敗する', async () => {
    mockFetch(async () => new Response('', { status: 502 }))

    await expect(reorderCards(1, [2])).rejects.toThrow(
      'カードを並び替えられませんでした（エラー 502）。',
    )
  })
})
