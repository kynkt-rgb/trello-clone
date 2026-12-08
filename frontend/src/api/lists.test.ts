import { afterEach, describe, expect, it, vi } from 'vitest'
import { createList, deleteList, updateList } from './lists'

function mockFetch(impl: () => Promise<Response>) {
  const fetchMock = vi.fn(impl)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('createList', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('POST /api/lists に名前を送り、保存されたリストを返す', async () => {
    const list = { id: 4, name: 'あとで', position: 3 }
    const fetchMock = mockFetch(async () => Response.json(list, { status: 201 }))

    await expect(createList('あとで')).resolves.toEqual(list)
    expect(fetchMock).toHaveBeenCalledWith('/api/lists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'あとで' }),
    })
  })

  it('サーバーが { message } を返したら、そのメッセージで失敗する', async () => {
    mockFetch(async () =>
      Response.json({ message: 'リストの名前は100文字以内で入力してください' }, { status: 400 }),
    )

    await expect(createList('あ'.repeat(101))).rejects.toThrow(
      'リストの名前は100文字以内で入力してください',
    )
  })

  it('本文が JSON でないエラーなら、ステータスコード入りのメッセージで失敗する', async () => {
    mockFetch(async () => new Response('', { status: 502 }))

    await expect(createList('あとで')).rejects.toThrow(
      'リストを追加できませんでした（エラー 502）。',
    )
  })
})

describe('updateList', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('PATCH /api/lists/{id} に名前を送り、保存されたリストを返す', async () => {
    const list = { id: 2, name: '進行中', position: 1 }
    const fetchMock = mockFetch(async () => Response.json(list))

    await expect(updateList(2, '進行中')).resolves.toEqual(list)
    expect(fetchMock).toHaveBeenCalledWith('/api/lists/2', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '進行中' }),
    })
  })

  it('サーバーが { message } を返したら、そのメッセージで失敗する', async () => {
    mockFetch(async () =>
      Response.json({ message: '指定したリストが見つかりません' }, { status: 404 }),
    )

    await expect(updateList(999, '進行中')).rejects.toThrow('指定したリストが見つかりません')
  })

  it('本文が JSON でないエラーなら、ステータスコード入りのメッセージで失敗する', async () => {
    mockFetch(async () => new Response('', { status: 502 }))

    await expect(updateList(2, '進行中')).rejects.toThrow(
      'リストの名前を変えられませんでした（エラー 502）。',
    )
  })
})

describe('deleteList', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('DELETE /api/lists/{id} を送る', async () => {
    const fetchMock = mockFetch(async () => new Response(null, { status: 204 }))

    await expect(deleteList(2)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/lists/2', { method: 'DELETE' })
  })

  it('サーバーが { message } を返したら、そのメッセージで失敗する', async () => {
    mockFetch(async () =>
      Response.json({ message: '指定したリストが見つかりません' }, { status: 404 }),
    )

    await expect(deleteList(999)).rejects.toThrow('指定したリストが見つかりません')
  })

  it('本文が JSON でないエラーなら、ステータスコード入りのメッセージで失敗する', async () => {
    mockFetch(async () => new Response('', { status: 502 }))

    await expect(deleteList(2)).rejects.toThrow('リストを削除できませんでした（エラー 502）。')
  })
})
