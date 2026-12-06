import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchBoard } from './board'

function mockFetch(impl: () => Promise<Response>) {
  const fetchMock = vi.fn(impl)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('fetchBoard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('GET /api/board を呼び、返ってきたボードを返す', async () => {
    const board = { lists: [{ id: 1, name: 'やること', position: 0 }], cards: [] }
    const fetchMock = mockFetch(async () => Response.json(board))

    await expect(fetchBoard()).resolves.toEqual(board)
    expect(fetchMock).toHaveBeenCalledWith('/api/board', undefined)
  })

  it('サーバーが { message } を返したら、そのメッセージで失敗する', async () => {
    mockFetch(async () =>
      Response.json({ message: 'データベースにつながりません' }, { status: 500 }),
    )

    await expect(fetchBoard()).rejects.toThrow('データベースにつながりません')
  })

  it('本文が JSON でないエラーなら、ステータスコード入りのメッセージで失敗する', async () => {
    mockFetch(async () => new Response('', { status: 502 }))

    await expect(fetchBoard()).rejects.toThrow('ボードを読み込めませんでした（エラー 502）。')
  })

  it('成功でも本文が JSON でなければ、読み取れないというメッセージで失敗する', async () => {
    mockFetch(async () => new Response('<!doctype html>', { status: 200 }))

    await expect(fetchBoard()).rejects.toThrow('ボードのデータを読み取れませんでした。')
  })

  it('サーバーにつながらないときは、バックエンドの起動を促すメッセージで失敗する', async () => {
    mockFetch(async () => {
      throw new TypeError('Failed to fetch')
    })

    await expect(fetchBoard()).rejects.toThrow('サーバーにつながりませんでした。')
  })
})
