import { afterEach, describe, expect, it, vi } from 'vitest'
import { createList } from './lists'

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
