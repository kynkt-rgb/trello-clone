import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board } from './types'

// backend/dev/seed-test-data.sql と同じ内容
const board: Board = {
  lists: [
    { id: 1, name: 'やること', position: 0 },
    { id: 2, name: '作業中', position: 1 },
    { id: 3, name: '完了', position: 2 },
  ],
  cards: [
    { id: 1, text: '買い物に行く', listId: 1, position: 0, priority: 'low', due: '2026-12-05' },
    { id: 2, text: 'レポートを書く', listId: 1, position: 1, priority: 'high', due: '2026-12-03' },
    { id: 3, text: '部屋の掃除', listId: 1, position: 2, priority: null, due: null },
    { id: 4, text: 'アプリを作る', listId: 2, position: 0, priority: null, due: null },
    {
      id: 5,
      text: 'API の設計を見直す',
      listId: 2,
      position: 1,
      priority: 'medium',
      due: '2026-12-10',
    },
  ],
}

describe('App（ボード画面）', () => {
  beforeEach(() => {
    // 期限の印の判定がずれないよう、今日を 2026-12-05 に固定する（Date だけを偽物にする）
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 5, 10, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('読み込んだリストを左から順に、カードを上から順に表示する', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(board)),
    )

    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'マイボード' })).toBeInTheDocument()
    expect(screen.getByText('読み込み中…')).toBeInTheDocument()

    const listTitles = await screen.findAllByRole('heading', { level: 2 })
    expect(listTitles.map((h) => h.textContent)).toEqual(['やること', '作業中', '完了'])

    const todo = screen.getByRole('region', { name: 'やること' })
    expect(
      within(todo)
        .getAllByRole('article')
        .map((a) => a.querySelector('p')?.textContent),
    ).toEqual(['買い物に行く', 'レポートを書く', '部屋の掃除'])

    // カードが 0 枚のリストは、タイトルだけが出る
    const done = screen.getByRole('region', { name: '完了' })
    expect(within(done).queryAllByRole('article')).toHaveLength(0)
  })

  it('優先順位と期限の印を出す（今日・過ぎています）', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(board)),
    )

    render(<App />)

    const shopping = (await screen.findByText('買い物に行く')).closest('article')!
    expect(within(shopping).getByText('低')).toBeInTheDocument()
    expect(within(shopping).getByText('期限 12/5（今日）')).toBeInTheDocument()

    const report = screen.getByText('レポートを書く').closest('article')!
    expect(within(report).getByText('高')).toBeInTheDocument()
    expect(within(report).getByText('期限 12/3（過ぎています）')).toBeInTheDocument()

    const api = screen.getByText('API の設計を見直す').closest('article')!
    expect(within(api).getByText('中')).toBeInTheDocument()
    expect(within(api).getByText('期限 12/10')).toBeInTheDocument()

    // 優先順位も期限もないカードには印を出さない
    const cleaning = screen.getByText('部屋の掃除').closest('article')!
    expect(cleaning.querySelectorAll('span')).toHaveLength(0)
  })

  it('読み込みに失敗したらエラーを出し、「再読み込み」で読み直せる', async () => {
    const fetchMock = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(new Response('', { status: 502 }))
      .mockResolvedValueOnce(Response.json(board))
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('ボードを読み込めませんでした（エラー 502）。')

    await userEvent.click(within(alert).getByRole('button', { name: '再読み込み' }))

    expect(await screen.findByText('買い物に行く')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('カードの文字は HTML として動かさず、そのまま文字として出す', async () => {
    const text = '<img src=x onerror="alert(1)">'
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          lists: [{ id: 1, name: 'やること', position: 0 }],
          cards: [{ id: 1, text, listId: 1, position: 0, priority: null, due: null }],
        }),
      ),
    )

    const { container } = render(<App />)

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })
})
