import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board, Card } from './types'

// backend/dev/seed-test-data.sql と同じ内容
const board: Board = {
  lists: [
    { id: 1, name: 'やること', position: 0 },
    { id: 2, name: '作業中', position: 1 },
    { id: 3, name: '完了', position: 2 },
  ],
  cards: [
    {
      id: 1,
      text: '買い物に行く',
      description: null,
      listId: 1,
      position: 0,
      priority: 'low',
      due: '2026-12-05',
      repeat: null,
    },
    {
      id: 2,
      text: 'レポートを書く',
      description: null,
      listId: 1,
      position: 1,
      priority: 'high',
      due: '2026-12-03',
      repeat: null,
    },
    {
      id: 3,
      text: '部屋の掃除',
      description: null,
      listId: 1,
      position: 2,
      priority: null,
      due: null,
      repeat: null,
    },
    {
      id: 4,
      text: 'アプリを作る',
      description: null,
      listId: 2,
      position: 0,
      priority: null,
      due: null,
      repeat: null,
    },
    {
      id: 5,
      text: 'API の設計を見直す',
      description: null,
      listId: 2,
      position: 1,
      priority: 'medium',
      due: '2026-12-10',
      repeat: null,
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
          cards: [
            { id: 1, text, description: null, listId: 1, position: 0, priority: null, due: null },
          ],
        }),
      ),
    )

    const { container } = render(<App />)

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })

  it('カードに詳細があれば、タイトルの下に出す', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          lists: [{ id: 1, name: 'やること', position: 0 }],
          cards: [
            {
              id: 1,
              text: '買い物に行く',
              description: '牛乳と卵も買う',
              listId: 1,
              position: 0,
              priority: null,
              due: null,
              repeat: null,
            },
          ],
        }),
      ),
    )

    render(<App />)

    const card = (await screen.findByText('買い物に行く')).closest('article')!
    expect(within(card).getByText('牛乳と卵も買う')).toBeInTheDocument()
  })
})

describe('App（カードの新規登録）', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /**
   * GET /api/board にはボードを、POST /api/lists/{listId}/cards には createResponse を返す fetch の偽物。
   */
  function mockApi(createResponse: () => Response) {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json(board)
      if (init?.method === 'POST') return createResponse()
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  function postCalls(fetchMock: ReturnType<typeof mockApi>) {
    return fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')
  }

  async function openForm() {
    render(<App />)
    await screen.findByText('買い物に行く')
    await userEvent.click(screen.getByRole('button', { name: '＋ 新規' }))
    return screen.getByRole('dialog', { name: 'カードを登録' })
  }

  it('ボードを読み込むまでは「＋ 新規」を押せない', async () => {
    mockApi(() => new Response('', { status: 500 }))

    render(<App />)

    expect(screen.getByRole('button', { name: '＋ 新規' })).toBeDisabled()
    await screen.findByText('買い物に行く')
    expect(screen.getByRole('button', { name: '＋ 新規' })).toBeEnabled()
  })

  it('入力した内容をサーバーに送り、保存されたカードをリストの一番下に出す', async () => {
    const saved: Card = {
      id: 7,
      text: '牛乳を買う',
      description: '低脂肪のもの',
      listId: 2,
      position: 2,
      priority: 'high',
      due: '2026-12-24',
      repeat: null,
    }
    const fetchMock = mockApi(() => Response.json(saved, { status: 201 }))

    const dialog = await openForm()
    // 開いたらタイトル欄にカーソルが入り、リストは一番左が選ばれている
    expect(within(dialog).getByRole('textbox', { name: 'タイトル（必須）' })).toHaveFocus()
    expect(within(dialog).getByRole('combobox', { name: 'リスト' })).toHaveValue('1')

    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: 'リスト' }),
      '作業中',
    )
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'タイトル（必須）' }),
      ' 牛乳を買う ',
    )
    await userEvent.type(within(dialog).getByRole('textbox', { name: '詳細' }), '低脂肪のもの')
    await userEvent.click(within(dialog).getByRole('radio', { name: '高' }))
    await userEvent.type(within(dialog).getByLabelText('期限'), '2026-12-24')
    await userEvent.click(within(dialog).getByRole('button', { name: '登録' }))

    // 前後の空白を取り除いて送る
    expect(postCalls(fetchMock)).toEqual([
      [
        '/api/lists/2/cards',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: '牛乳を買う',
            description: '低脂肪のもの',
            priority: 'high',
            due: '2026-12-24',
            repeat: null,
          }),
        },
      ],
    ])

    // フォームが閉じ、「作業中」の一番下にカードが出て、フォーカスは「＋ 新規」に戻る
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const doing = screen.getByRole('region', { name: '作業中' })
    const cards = within(doing).getAllByRole('article')
    expect(cards.map((a) => a.querySelector('p')?.textContent)).toEqual([
      'アプリを作る',
      'API の設計を見直す',
      '牛乳を買う',
    ])
    expect(within(cards[2]).getByText('低脂肪のもの')).toBeInTheDocument()
    expect(within(cards[2]).getByText('高')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '＋ 新規' })).toHaveFocus()
  })

  it('期限を入れたあと「期限なし」を押すと、期限なしで送る', async () => {
    const fetchMock = mockApi(() =>
      Response.json(
        { ...board.cards[0], id: 7, text: '牛乳を買う', position: 2, priority: null, due: null },
        { status: 201 },
      ),
    )

    const dialog = await openForm()
    // 期限が空のあいだは「期限なし」を出さない
    expect(within(dialog).queryByRole('button', { name: '期限なし' })).not.toBeInTheDocument()
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'タイトル（必須）' }),
      '牛乳を買う',
    )
    await userEvent.type(within(dialog).getByLabelText('期限'), '2026-12-24')
    await userEvent.click(within(dialog).getByRole('button', { name: '期限なし' }))
    expect(within(dialog).getByLabelText('期限')).toHaveValue('')
    await userEvent.click(within(dialog).getByRole('button', { name: '登録' }))

    const body = JSON.parse(postCalls(fetchMock)[0][1]?.body as string) as Record<string, unknown>
    expect(body.due).toBeNull()
  })

  it('タイトルだけでも登録でき、ほかの項目は null で送る', async () => {
    const fetchMock = mockApi(() =>
      Response.json(
        {
          id: 8,
          text: '散歩',
          description: null,
          listId: 1,
          position: 3,
          priority: null,
          due: null,
          repeat: null,
        },
        { status: 201 },
      ),
    )

    const dialog = await openForm()
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'タイトル（必須）' }),
      '散歩{Enter}',
    )

    expect(postCalls(fetchMock)[0][1]?.body).toBe(
      JSON.stringify({ text: '散歩', description: null, priority: null, due: null, repeat: null }),
    )
    expect(
      await within(screen.getByRole('region', { name: 'やること' })).findByText('散歩'),
    ).toBeInTheDocument()
  })

  it('タイトルが空（空白だけ）なら送らずに、入力を促すメッセージを出す', async () => {
    const fetchMock = mockApi(() => new Response('', { status: 500 }))

    const dialog = await openForm()
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'タイトル（必須）' }), '   ')
    await userEvent.click(within(dialog).getByRole('button', { name: '登録' }))

    expect(within(dialog).getByRole('alert')).toHaveTextContent('タイトルを入力してください')
    expect(postCalls(fetchMock)).toHaveLength(0)
  })

  it('保存できなかったら、サーバーのメッセージを出してフォームを開いたままにする', async () => {
    mockApi(() => Response.json({ message: '指定したリストが見つかりません' }, { status: 404 }))

    const dialog = await openForm()
    const title = within(dialog).getByRole('textbox', { name: 'タイトル（必須）' })
    await userEvent.type(title, '牛乳を買う')
    await userEvent.click(within(dialog).getByRole('button', { name: '登録' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      '指定したリストが見つかりません',
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(title).toHaveValue('牛乳を買う')
    expect(within(dialog).getByRole('button', { name: '登録' })).toBeEnabled()
    expect(screen.queryByText('牛乳を買う', { selector: 'article p' })).not.toBeInTheDocument()
  })

  it('「キャンセル」か Esc で、何も送らずに閉じる', async () => {
    const fetchMock = mockApi(() => new Response('', { status: 500 }))

    let dialog = await openForm()
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'タイトル（必須）' }), 'あ')
    await userEvent.click(within(dialog).getByRole('button', { name: 'キャンセル' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '＋ 新規' })).toHaveFocus()

    await userEvent.click(screen.getByRole('button', { name: '＋ 新規' }))
    dialog = screen.getByRole('dialog', { name: 'カードを登録' })
    // 開き直したら、前の入力は残っていない
    expect(within(dialog).getByRole('textbox', { name: 'タイトル（必須）' })).toHaveValue('')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    expect(postCalls(fetchMock)).toHaveLength(0)
  })
})

describe('App（カードの詳細ダイアログ）', () => {
  beforeEach(() => {
    // 期限の印の判定がずれないよう、今日を 2026-12-05 に固定する
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 5, 10, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  /** 1 枚目に詳細つきのカードを入れたボードを返す */
  function mockBoard() {
    const fetchMock = vi.fn(async () =>
      Response.json({
        ...board,
        cards: [
          { ...board.cards[0], description: '牛乳と卵\nパンも買う' },
          ...board.cards.slice(1),
        ],
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('カードを押すと、タイトル・リスト・優先度・期限・詳細を出す', async () => {
    const fetchMock = mockBoard()
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: '買い物に行く' }))

    const dialog = screen.getByRole('dialog', { name: '買い物に行く' })
    expect(within(dialog).getByRole('heading', { name: '買い物に行く' })).toBeInTheDocument()
    expect(within(dialog).getByText('リスト').nextElementSibling).toHaveTextContent('やること')
    expect(within(dialog).getByText('優先度').nextElementSibling).toHaveTextContent('低')
    expect(within(dialog).getByText('期限').nextElementSibling).toHaveTextContent(
      '2026年12月5日（今日）',
    )
    // 詳細は全文を、改行もそのまま出す
    expect(within(dialog).getByText('詳細').nextElementSibling?.textContent).toBe(
      '牛乳と卵\nパンも買う',
    )
    // 見るだけなので、開いても API は呼ばない（最初の読み込みだけ）
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('別のリストのカードを押すと、そのリストの名前を出す', async () => {
    mockBoard()
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: 'API の設計を見直す' }))

    const dialog = screen.getByRole('dialog', { name: 'API の設計を見直す' })
    expect(within(dialog).getByText('リスト').nextElementSibling).toHaveTextContent('作業中')
    expect(within(dialog).getByText('期限').nextElementSibling).toHaveTextContent('2026年12月10日')
  })

  it('設定していない項目は「なし」と出す', async () => {
    mockBoard()
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: '部屋の掃除' }))

    const dialog = screen.getByRole('dialog', { name: '部屋の掃除' })
    expect(within(dialog).getByText('優先度').nextElementSibling).toHaveTextContent('なし')
    expect(within(dialog).getByText('期限').nextElementSibling).toHaveTextContent('なし')
    expect(within(dialog).getByText('詳細').nextElementSibling).toHaveTextContent('なし')
  })

  it('「閉じる」・Esc・外側のクリックで閉じ、フォーカスを押したカードに戻す', async () => {
    mockBoard()
    render(<App />)
    const cardButton = await screen.findByRole('button', { name: 'レポートを書く' })

    // 「閉じる」ボタン（開いたらここにフォーカスが入る）
    await userEvent.click(cardButton)
    const closeButton = screen.getByRole('button', { name: '閉じる' })
    expect(closeButton).toHaveFocus()
    await userEvent.click(closeButton)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(cardButton).toHaveFocus()

    // Esc（キーボードで開く）
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'レポートを書く' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(cardButton).toHaveFocus()

    // 外側（暗くなっている部分）のクリック。ダイアログの中を押しても閉じない
    await userEvent.click(cardButton)
    const dialog = screen.getByRole('dialog', { name: 'レポートを書く' })
    await userEvent.click(within(dialog).getByText('リスト'))
    expect(dialog).toBeInTheDocument()
    await userEvent.click(dialog)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(cardButton).toHaveFocus()
  })
})

describe('App（カードの編集）', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 5, 10, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  /**
   * GET /api/board にはボードを、PATCH /api/cards/{id} には updateResponse を返す fetch の偽物。
   */
  function mockApi(updateResponse: () => Response) {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json(board)
      if (init?.method === 'PATCH') return updateResponse()
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  function patchCalls(fetchMock: ReturnType<typeof mockApi>) {
    return fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH')
  }

  /** 「レポートを書く」（高・期限 12/3）の詳細ダイアログを開き、「編集」を押す */
  async function startEditing() {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'レポートを書く' }))
    await userEvent.click(screen.getByRole('button', { name: '編集' }))
    return screen.getByRole('dialog', { name: 'カードを編集' })
  }

  it('「編集」を押すと、今の内容が入った入力欄に変わる', async () => {
    mockApi(() => new Response('', { status: 500 }))

    const dialog = await startEditing()

    const title = within(dialog).getByRole('textbox', { name: 'タイトル（必須）' })
    expect(title).toHaveValue('レポートを書く')
    expect(title).toHaveFocus()
    expect(within(dialog).getByRole('textbox', { name: '詳細' })).toHaveValue('')
    expect(within(dialog).getByRole('radio', { name: '高' })).toBeChecked()
    expect(within(dialog).getByLabelText('期限')).toHaveValue('2026-12-03')
  })

  it('書き換えて保存すると、サーバーに送り、ボードとダイアログに反映する', async () => {
    const saved: Card = {
      id: 2,
      text: 'レポートを仕上げる',
      description: '図を 2 枚入れる',
      listId: 1,
      position: 1,
      priority: 'low',
      due: '2026-12-24',
      repeat: null,
    }
    const fetchMock = mockApi(() => Response.json(saved))

    const dialog = await startEditing()
    const title = within(dialog).getByRole('textbox', { name: 'タイトル（必須）' })
    await userEvent.clear(title)
    await userEvent.type(title, ' レポートを仕上げる ')
    await userEvent.type(within(dialog).getByRole('textbox', { name: '詳細' }), '図を 2 枚入れる')
    await userEvent.click(within(dialog).getByRole('radio', { name: '低' }))
    const due = within(dialog).getByLabelText('期限')
    await userEvent.clear(due)
    await userEvent.type(due, '2026-12-24')
    await userEvent.click(within(dialog).getByRole('button', { name: '保存' }))

    expect(patchCalls(fetchMock)).toEqual([
      [
        '/api/cards/2',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: 'レポートを仕上げる',
            description: '図を 2 枚入れる',
            priority: 'low',
            due: '2026-12-24',
            repeat: null,
          }),
        },
      ],
    ])

    // ダイアログは見る表示に戻り、新しい内容を出す。フォーカスは「編集」ボタン
    const detail = await screen.findByRole('dialog', { name: 'レポートを仕上げる' })
    expect(within(detail).getByText('優先度').nextElementSibling).toHaveTextContent('低')
    expect(within(detail).getByText('期限').nextElementSibling).toHaveTextContent('2026年12月24日')
    expect(within(detail).getByText('詳細').nextElementSibling).toHaveTextContent('図を 2 枚入れる')
    expect(within(detail).getByRole('button', { name: '編集' })).toHaveFocus()

    // ボードのカードも、同じ場所のまま新しい内容になる
    await userEvent.click(within(detail).getByRole('button', { name: '閉じる' }))
    const todo = screen.getByRole('region', { name: 'やること' })
    const cards = within(todo).getAllByRole('article')
    expect(cards.map((a) => a.querySelector('p')?.textContent)).toEqual([
      '買い物に行く',
      'レポートを仕上げる',
      '部屋の掃除',
    ])
    expect(within(cards[1]).getByText('低')).toBeInTheDocument()
    expect(within(cards[1]).getByText('期限 12/24')).toBeInTheDocument()
    expect(within(cards[1]).getByText('図を 2 枚入れる')).toBeInTheDocument()
  })

  it.each([
    ['毎日', 'daily', '毎日（「完了」に入れると、次の日に「やること」へ戻る）', '↻ 毎日'],
    [
      '1日おき',
      'every_other_day',
      '1日おき（「完了」に入れると、2日後に「やること」へ戻る）',
      '↻ 1日おき',
    ],
  ])(
    '繰り返しを「%s」にして保存すると %s で送り、カードとダイアログに繰り返しを出す',
    async (label, value, detailText, badge) => {
      const fetchMock = mockApi(() => Response.json({ ...board.cards[1], repeat: value }))

      const dialog = await startEditing()
      const group = within(dialog).getByRole('group', { name: '繰り返し' })
      expect(within(group).getByRole('radio', { name: 'しない' })).toBeChecked()
      await userEvent.click(within(group).getByRole('radio', { name: label }))
      expect(within(group).getByRole('radio', { name: label })).toBeChecked()
      await userEvent.click(within(dialog).getByRole('button', { name: '保存' }))

      const body = JSON.parse(patchCalls(fetchMock)[0][1]?.body as string) as Record<
        string,
        unknown
      >
      expect(body.repeat).toBe(value)
      const detail = await screen.findByRole('dialog', { name: 'レポートを書く' })
      expect(within(detail).getByText('繰り返し').nextElementSibling).toHaveTextContent(detailText)

      await userEvent.click(within(detail).getByRole('button', { name: '閉じる' }))
      const card = screen.getByRole('button', { name: 'レポートを書く' }).closest('article')!
      expect(within(card).getByText(badge)).toBeInTheDocument()
    },
  )

  it('繰り返しのカードを編集すると、今の繰り返しが選ばれた状態から始まり、「しない」で null を送る', async () => {
    const repeating = { ...board.cards[1], repeat: 'every_other_day' as const }
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board')
        return Response.json({
          ...board,
          cards: board.cards.map((c) => (c.id === 2 ? repeating : c)),
        })
      if (input === '/api/cards/2' && init?.method === 'PATCH')
        return Response.json({ ...repeating, repeat: null })
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const dialog = await startEditing()
    expect(within(dialog).getByRole('radio', { name: '1日おき' })).toBeChecked()
    await userEvent.click(within(dialog).getByRole('radio', { name: 'しない' }))
    await userEvent.click(within(dialog).getByRole('button', { name: '保存' }))

    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect((JSON.parse(patch?.[1]?.body as string) as Record<string, unknown>).repeat).toBeNull()
    const detail = await screen.findByRole('dialog', { name: 'レポートを書く' })
    expect(within(detail).getByText('繰り返し').nextElementSibling).toHaveTextContent('しない')
  })

  it('優先度・期限を「なし」にすると null で送る', async () => {
    const fetchMock = mockApi(() =>
      Response.json({
        ...board.cards[1],
        priority: null,
        due: null,
        repeat: null,
      }),
    )

    const dialog = await startEditing()
    await userEvent.click(within(dialog).getByRole('radio', { name: 'なし' }))
    // 「期限なし」を押すと期限の欄が空になり、ボタンは消えてフォーカスが期限の欄へ移る
    await userEvent.click(within(dialog).getByRole('button', { name: '期限なし' }))
    expect(within(dialog).getByLabelText('期限')).toHaveValue('')
    expect(within(dialog).getByLabelText('期限')).toHaveFocus()
    expect(within(dialog).queryByRole('button', { name: '期限なし' })).not.toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: '保存' }))

    expect(patchCalls(fetchMock)[0][1]?.body).toBe(
      JSON.stringify({
        text: 'レポートを書く',
        description: null,
        priority: null,
        due: null,
        repeat: null,
      }),
    )
    const detail = await screen.findByRole('dialog', { name: 'レポートを書く' })
    expect(within(detail).getByText('優先度').nextElementSibling).toHaveTextContent('なし')
    expect(within(detail).getByText('期限').nextElementSibling).toHaveTextContent('なし')
  })

  it('タイトルが空なら送らずに、入力を促すメッセージを出す', async () => {
    const fetchMock = mockApi(() => new Response('', { status: 500 }))

    const dialog = await startEditing()
    await userEvent.clear(within(dialog).getByRole('textbox', { name: 'タイトル（必須）' }))
    await userEvent.click(within(dialog).getByRole('button', { name: '保存' }))

    expect(within(dialog).getByRole('alert')).toHaveTextContent('タイトルを入力してください')
    expect(patchCalls(fetchMock)).toHaveLength(0)
  })

  it('保存できなかったら、メッセージを出して入力した内容を残す', async () => {
    mockApi(() => Response.json({ message: '指定したカードが見つかりません' }, { status: 404 }))

    const dialog = await startEditing()
    const title = within(dialog).getByRole('textbox', { name: 'タイトル（必須）' })
    await userEvent.type(title, '！')
    await userEvent.click(within(dialog).getByRole('button', { name: '保存' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      '指定したカードが見つかりません',
    )
    expect(title).toHaveValue('レポートを書く！')
    expect(within(dialog).getByRole('button', { name: '保存' })).toBeEnabled()
    // ボードのカードは元のまま
    expect(screen.getByRole('button', { name: 'レポートを書く' })).toBeInTheDocument()
  })

  it('「キャンセル」か Esc で、何も送らずに見る表示に戻る。編集中は外側を押しても閉じない', async () => {
    const fetchMock = mockApi(() => new Response('', { status: 500 }))

    let dialog = await startEditing()
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'タイトル（必須）' }), 'あ')
    // 編集中に外側（暗い部分）を押しても閉じない
    await userEvent.click(dialog)
    expect(within(dialog).getByRole('textbox', { name: 'タイトル（必須）' })).toHaveValue(
      'レポートを書くあ',
    )

    await userEvent.click(within(dialog).getByRole('button', { name: 'キャンセル' }))
    dialog = screen.getByRole('dialog', { name: 'レポートを書く' })
    expect(within(dialog).getByRole('button', { name: '編集' })).toHaveFocus()

    // 編集し直すと、前の入力は残っていない
    await userEvent.click(within(dialog).getByRole('button', { name: '編集' }))
    expect(screen.getByRole('textbox', { name: 'タイトル（必須）' })).toHaveValue('レポートを書く')

    // 編集中の Esc は見る表示に戻るだけ。もう一度 Esc でダイアログが閉じる
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'レポートを書く' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    expect(patchCalls(fetchMock)).toHaveLength(0)
  })
})

describe('App（詳細ダイアログからカードを別のリストへ移す）', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 5, 10, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  // 「レポートを書く」（id 2）を「作業中」の一番下へ移したあと、サーバーが返すカード
  const movedToDoing: Card[] = [
    { ...board.cards[0], position: 0 },
    { ...board.cards[2], position: 1 },
    { ...board.cards[3], position: 0 },
    { ...board.cards[4], position: 1 },
    { ...board.cards[1], listId: 2, position: 2 },
  ]

  /**
   * GET /api/board にはボードを、PUT /api/cards/{id}/move には moveResponse を、
   * PATCH /api/cards/{id} には updateResponse を返す fetch の偽物。
   */
  function mockApi(moveResponse: () => Response, updateResponse?: () => Response) {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json(board)
      if (init?.method === 'PUT') return moveResponse()
      if (init?.method === 'PATCH' && updateResponse) return updateResponse()
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  function callsOf(fetchMock: ReturnType<typeof mockApi>, method: string) {
    return fetchMock.mock.calls.filter(([, init]) => init?.method === method)
  }

  function titlesIn(listName: string) {
    return within(screen.getByRole('region', { name: listName }))
      .getAllByRole('article')
      .map((a) => a.querySelector('p')?.textContent)
  }

  async function openDetail(title: string) {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: title }))
    return screen.getByRole('dialog', { name: title })
  }

  it('今のリスト以外への移動ボタンを出す', async () => {
    mockApi(() => new Response('', { status: 500 }))

    const dialog = await openDetail('レポートを書く')

    expect(within(dialog).queryByRole('button', { name: 'やることへ' })).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '作業中へ' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '完了へ' })).toBeInTheDocument()
  })

  it('移動ボタンを押すと、そのリストの一番下へ移して保存し、ボードとダイアログに反映する', async () => {
    const fetchMock = mockApi(() => Response.json({ cards: movedToDoing }))

    const dialog = await openDetail('レポートを書く')
    await userEvent.click(within(dialog).getByRole('button', { name: '作業中へ' }))

    // 一番下 = 「作業中」に今ある 2 枚の次（position 2）
    expect(callsOf(fetchMock, 'PUT')).toEqual([
      [
        '/api/cards/2/move',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ listId: 2, position: 2 }),
        },
      ],
    ])

    expect(titlesIn('やること')).toEqual(['買い物に行く', '部屋の掃除'])
    expect(titlesIn('作業中')).toEqual(['アプリを作る', 'API の設計を見直す', 'レポートを書く'])

    // ダイアログは開いたまま、新しいリストを出す。押したボタンは消えるので、フォーカスは「×」へ
    expect(within(dialog).getByText('リスト').nextElementSibling).toHaveTextContent('作業中')
    expect(within(dialog).getByRole('button', { name: 'やることへ' })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: '作業中へ' })).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '閉じる' })).toHaveFocus()

    // 閉じたら、移った先のカードにフォーカスを戻す
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'レポートを書く' })).toHaveFocus()
  })

  it('移動できなかったら、メッセージを出してボードはそのままにする', async () => {
    mockApi(() => Response.json({ message: '指定したリストが見つかりません' }, { status: 404 }))

    const dialog = await openDetail('レポートを書く')
    await userEvent.click(within(dialog).getByRole('button', { name: '完了へ' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      '指定したリストが見つかりません',
    )
    expect(within(dialog).getByText('リスト').nextElementSibling).toHaveTextContent('やること')
    expect(titlesIn('やること')).toEqual(['買い物に行く', 'レポートを書く', '部屋の掃除'])
  })

  it('編集でリストを変えて保存すると、内容を保存してからそのリストの一番下へ移す', async () => {
    const fetchMock = mockApi(
      () =>
        Response.json({
          cards: movedToDoing.map((c) => (c.id === 2 ? { ...c, text: 'レポートを仕上げる' } : c)),
        }),
      () => Response.json({ ...board.cards[1], text: 'レポートを仕上げる' }),
    )

    const dialog = await openDetail('レポートを書く')
    await userEvent.click(within(dialog).getByRole('button', { name: '編集' }))
    const list = within(dialog).getByRole('combobox', { name: 'リスト' })
    // 開いたときは今のリストが選ばれている
    expect(list).toHaveValue('1')
    await userEvent.selectOptions(list, '作業中')
    const title = within(dialog).getByRole('textbox', { name: 'タイトル（必須）' })
    await userEvent.clear(title)
    await userEvent.type(title, 'レポートを仕上げる')
    await userEvent.click(within(dialog).getByRole('button', { name: '保存' }))

    // 先に内容を保存し、次に移す
    expect(fetchMock.mock.calls.slice(1).map(([url, init]) => [init?.method, url])).toEqual([
      ['PATCH', '/api/cards/2'],
      ['PUT', '/api/cards/2/move'],
    ])
    expect(callsOf(fetchMock, 'PUT')[0][1]?.body).toBe(JSON.stringify({ listId: 2, position: 2 }))

    const detail = await screen.findByRole('dialog', { name: 'レポートを仕上げる' })
    expect(within(detail).getByText('リスト').nextElementSibling).toHaveTextContent('作業中')
    expect(titlesIn('作業中')).toEqual(['アプリを作る', 'API の設計を見直す', 'レポートを仕上げる'])
  })

  it('編集でリストを変えなければ、移さない', async () => {
    const fetchMock = mockApi(
      () => new Response('', { status: 500 }),
      () => Response.json({ ...board.cards[1], priority: 'low' }),
    )

    const dialog = await openDetail('レポートを書く')
    await userEvent.click(within(dialog).getByRole('button', { name: '編集' }))
    await userEvent.click(within(dialog).getByRole('radio', { name: '低' }))
    await userEvent.click(within(dialog).getByRole('button', { name: '保存' }))

    await screen.findByRole('dialog', { name: 'レポートを書く' })
    expect(callsOf(fetchMock, 'PATCH')).toHaveLength(1)
    expect(callsOf(fetchMock, 'PUT')).toHaveLength(0)
  })
})

describe('App（カードの削除）', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** GET /api/board にはボードを、DELETE /api/cards/{id} には deleteResponse を返す fetch の偽物 */
  function mockApi(deleteResponse: () => Response) {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json(board)
      if (init?.method === 'DELETE') return deleteResponse()
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  function deleteCalls(fetchMock: ReturnType<typeof mockApi>) {
    return fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE')
  }

  function titlesIn(listName: string) {
    return within(screen.getByRole('region', { name: listName }))
      .getAllByRole('article')
      .map((a) => a.querySelector('p')?.textContent)
  }

  /** カードの詳細を開いて「削除」を押し、確認の表示を返す */
  async function openConfirm(title: string) {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: title }))
    await userEvent.click(
      within(screen.getByRole('dialog', { name: title })).getByRole('button', { name: '削除' }),
    )
    return screen.getByRole('dialog', { name: 'カードを削除しますか？' })
  }

  it('「削除」を押すと、すぐには消さずに確認を出す（フォーカスは「キャンセル」）', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 204 }))

    const dialog = await openConfirm('レポートを書く')

    expect(dialog).toHaveTextContent('「レポートを書く」を削除します。削除すると元に戻せません。')
    expect(within(dialog).getByRole('button', { name: 'キャンセル' })).toHaveFocus()
    expect(deleteCalls(fetchMock)).toHaveLength(0)
  })

  it('「削除する」を押すと、サーバーで消してダイアログを閉じ、ボードからカードを消す', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 204 }))

    const dialog = await openConfirm('レポートを書く')
    await userEvent.click(within(dialog).getByRole('button', { name: '削除する' }))

    expect(deleteCalls(fetchMock)).toEqual([['/api/cards/2', { method: 'DELETE' }]])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(titlesIn('やること')).toEqual(['買い物に行く', '部屋の掃除'])
    expect(titlesIn('作業中')).toEqual(['アプリを作る', 'API の設計を見直す'])
    // 消したカードには戻せないので、「＋ 新規」ボタンにフォーカスを移す
    expect(screen.getByRole('button', { name: '＋ 新規' })).toHaveFocus()
  })

  it('「キャンセル」か Esc で、何も送らずに見る表示に戻る。確認中は外側を押しても閉じない', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 204 }))

    let dialog = await openConfirm('レポートを書く')
    await userEvent.click(within(dialog).getByRole('button', { name: 'キャンセル' }))
    dialog = screen.getByRole('dialog', { name: 'レポートを書く' })
    expect(within(dialog).getByRole('button', { name: '削除' })).toHaveFocus()

    await userEvent.click(within(dialog).getByRole('button', { name: '削除' }))
    await userEvent.keyboard('{Escape}')
    dialog = screen.getByRole('dialog', { name: 'レポートを書く' })

    await userEvent.click(within(dialog).getByRole('button', { name: '削除' }))
    // ダイアログの外（暗い部分）を押しても閉じない
    await userEvent.click(screen.getByRole('dialog'))
    expect(screen.getByRole('dialog', { name: 'カードを削除しますか？' })).toBeInTheDocument()

    expect(deleteCalls(fetchMock)).toHaveLength(0)
    expect(titlesIn('やること')).toEqual(['買い物に行く', 'レポートを書く', '部屋の掃除'])
  })

  it('消せなかったら、メッセージを出してカードを残す', async () => {
    mockApi(() => Response.json({ message: '指定したカードが見つかりません' }, { status: 404 }))

    const dialog = await openConfirm('レポートを書く')
    await userEvent.click(within(dialog).getByRole('button', { name: '削除する' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      '指定したカードが見つかりません',
    )
    expect(within(dialog).getByRole('button', { name: '削除する' })).toBeEnabled()
    expect(titlesIn('やること')).toEqual(['買い物に行く', 'レポートを書く', '部屋の掃除'])
  })
})

describe('App（カードの並び替え）', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // 「やること」を優先順位順に並べ直したあと、サーバーが返すカード
  // （レポートを書く：高 → 買い物に行く：低 → 部屋の掃除：なし）
  const sortedTodo: Card[] = [
    { ...board.cards[1], position: 0 },
    { ...board.cards[0], position: 1 },
    { ...board.cards[2], position: 2 },
  ]

  /** GET /api/board にはボードを、PUT /api/lists/{id}/card-order には orderResponse を返す fetch の偽物 */
  function mockApi(orderResponse: () => Response) {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json(board)
      if (init?.method === 'PUT') return orderResponse()
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  function callsOf(fetchMock: ReturnType<typeof mockApi>, method: string) {
    return fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === method)
  }

  function titlesIn(listName: string) {
    return within(screen.getByRole('region', { name: listName }))
      .getAllByRole('article')
      .map((a) => a.querySelector('p')?.textContent)
  }

  async function sortButton(listName: string) {
    return screen.findByRole('button', { name: `「${listName}」のカードを並び替える` })
  }

  it('「⇅」を押すとメニューを開き、1 つ目の項目にフォーカスを入れる。Esc で何もせずに閉じる', async () => {
    const fetchMock = mockApi(() => Response.json({ cards: sortedTodo }))
    render(<App />)

    const button = await sortButton('やること')
    await userEvent.click(button)

    const menu = screen.getByRole('menu', { name: '並び替え' })
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['優先順位順（高 → 低）', '期限順（近い → 遠い）'])
    expect(within(menu).getByRole('menuitem', { name: '優先順位順（高 → 低）' })).toHaveFocus()

    await userEvent.keyboard('{ArrowDown}')
    expect(within(menu).getByRole('menuitem', { name: '期限順（近い → 遠い）' })).toHaveFocus()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
    expect(callsOf(fetchMock, 'PUT')).toHaveLength(0)
    expect(titlesIn('やること')).toEqual(['買い物に行く', 'レポートを書く', '部屋の掃除'])
  })

  it('メニューの外を押すと、何もせずに閉じる', async () => {
    const fetchMock = mockApi(() => Response.json({ cards: sortedTodo }))
    render(<App />)

    await userEvent.click(await sortButton('やること'))
    await userEvent.click(screen.getByRole('heading', { name: 'マイボード' }))

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(callsOf(fetchMock, 'PUT')).toHaveLength(0)
  })

  it('並べ方を選ぶと、並べ直してサーバーに id の順を送る', async () => {
    const fetchMock = mockApi(() => Response.json({ cards: sortedTodo }))
    render(<App />)

    await userEvent.click(await sortButton('やること'))
    await userEvent.click(screen.getByRole('menuitem', { name: '優先順位順（高 → 低）' }))

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(titlesIn('やること')).toEqual(['レポートを書く', '買い物に行く', '部屋の掃除'])
    expect(callsOf(fetchMock, 'PUT')).toEqual([
      [
        '/api/lists/1/card-order',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardIds: [2, 1, 3] }),
        },
      ],
    ])
    // ほかのリストは変わらない
    expect(titlesIn('作業中')).toEqual(['アプリを作る', 'API の設計を見直す'])
  })

  it('期限順を選ぶと、期限が近い順（期限なしは下）に並べる', async () => {
    const fetchMock = mockApi(() =>
      Response.json({
        cards: [
          { ...board.cards[4], position: 0 },
          { ...board.cards[3], position: 1 },
        ],
      }),
    )
    render(<App />)

    await userEvent.click(await sortButton('作業中'))
    await userEvent.click(screen.getByRole('menuitem', { name: '期限順（近い → 遠い）' }))

    expect(titlesIn('作業中')).toEqual(['API の設計を見直す', 'アプリを作る'])
    expect(callsOf(fetchMock, 'PUT')[0][0]).toBe('/api/lists/2/card-order')
  })

  it('並べ直しても順番が変わらないときは、何も送らない', async () => {
    const fetchMock = mockApi(() => Response.json({ cards: sortedTodo }))
    render(<App />)

    await userEvent.click(await sortButton('やること'))
    await userEvent.click(screen.getByRole('menuitem', { name: '優先順位順（高 → 低）' }))
    // もう並んでいるので、もう一度選んでも送らない
    await userEvent.click(await sortButton('やること'))
    await userEvent.click(screen.getByRole('menuitem', { name: '優先順位順（高 → 低）' }))

    expect(callsOf(fetchMock, 'PUT')).toHaveLength(1)
  })

  it('カードが 2 枚より少ないリストでは「⇅」を押せない', async () => {
    mockApi(() => Response.json({ cards: [] }))
    render(<App />)

    expect(await sortButton('完了')).toBeDisabled()
    expect(await sortButton('やること')).toBeEnabled()
  })

  it('保存できなかったら、メッセージを出してボードを読み込み直す', async () => {
    const fetchMock = mockApi(() =>
      Response.json(
        {
          message: '並べるカードが、リストのカードと合っていません。ボードを読み込み直してください',
        },
        { status: 400 },
      ),
    )
    render(<App />)

    await userEvent.click(await sortButton('やること'))
    await userEvent.click(screen.getByRole('menuitem', { name: '優先順位順（高 → 低）' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '並べるカードが、リストのカードと合っていません。ボードを読み込み直してください ボードを読み込み直しました。',
    )
    // 読み込み直して、データベースの並びに戻る
    expect(callsOf(fetchMock, 'GET')).toHaveLength(2)
    await vi.waitFor(() =>
      expect(titlesIn('やること')).toEqual(['買い物に行く', 'レポートを書く', '部屋の掃除']),
    )
  })
})

describe('App（リストの追加）', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** GET /api/board にはボードを、POST /api/lists には createResponse を返す fetch の偽物 */
  function mockApi(createResponse: (name: string) => Response) {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json(board)
      if (input === '/api/lists' && init?.method === 'POST') {
        const { name } = JSON.parse(init.body as string) as { name: string }
        return createResponse(name)
      }
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  function postCalls(fetchMock: ReturnType<typeof mockApi>) {
    return fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')
  }

  function listNames() {
    return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'))
  }

  let nextId = 4
  const created = (name: string) =>
    Response.json({ id: nextId, name, position: nextId++ - 1 }, { status: 201 })

  beforeEach(() => {
    nextId = 4
  })

  it('「＋ リストを追加」を押すと入力欄に変わり、入力欄にフォーカスが入る', async () => {
    mockApi(created)
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: '＋ リストを追加' }))

    expect(screen.getByRole('textbox', { name: 'リストの名前' })).toHaveFocus()
    expect(screen.getByRole('button', { name: '追加' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '＋ リストを追加' })).not.toBeInTheDocument()
  })

  it('名前を入れて Enter を押すと、前後の空白を取って送り、一番右にリストを出す。続けて追加できる', async () => {
    const fetchMock = mockApi(created)
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: '＋ リストを追加' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'リストの名前' }), '  あとで  {Enter}')

    expect(await screen.findByRole('region', { name: 'あとで' })).toBeInTheDocument()
    expect(listNames()).toEqual(['やること', '作業中', '完了', 'あとで'])
    expect(postCalls(fetchMock)).toEqual([
      [
        '/api/lists',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'あとで' }),
        },
      ],
    ])

    // 入力欄は空になって開いたまま。「追加」ボタンでも追加できる
    const input = screen.getByRole('textbox', { name: 'リストの名前' })
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    await userEvent.type(input, 'いつか')
    await userEvent.click(screen.getByRole('button', { name: '追加' }))

    expect(await screen.findByRole('region', { name: 'いつか' })).toBeInTheDocument()
    expect(listNames()).toEqual(['やること', '作業中', '完了', 'あとで', 'いつか'])
  })

  it('名前が空（空白だけ）なら送らずに、入力を促すメッセージを出す', async () => {
    const fetchMock = mockApi(created)
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: '＋ リストを追加' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'リストの名前' }), '   {Enter}')

    expect(screen.getByRole('alert')).toHaveTextContent('リストの名前を入力してください')
    expect(screen.getByRole('textbox', { name: 'リストの名前' })).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(postCalls(fetchMock)).toHaveLength(0)
  })

  it('保存できなかったら、サーバーのメッセージを出して入力した名前を残す', async () => {
    mockApi(() =>
      Response.json({ message: 'リストの名前は100文字以内で入力してください' }, { status: 400 }),
    )
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: '＋ リストを追加' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'リストの名前' }), 'あとで{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'リストの名前は100文字以内で入力してください',
    )
    expect(screen.getByRole('textbox', { name: 'リストの名前' })).toHaveValue('あとで')
    expect(listNames()).toEqual(['やること', '作業中', '完了'])
  })

  it('「キャンセル」か Esc で、何も送らずに閉じてボタンにフォーカスを戻す', async () => {
    const fetchMock = mockApi(created)
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: '＋ リストを追加' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'リストの名前' }), 'あとで')
    await userEvent.click(screen.getByRole('button', { name: 'キャンセル' }))
    expect(screen.getByRole('button', { name: '＋ リストを追加' })).toHaveFocus()

    await userEvent.click(screen.getByRole('button', { name: '＋ リストを追加' }))
    // 閉じたら入力は消える
    expect(screen.getByRole('textbox', { name: 'リストの名前' })).toHaveValue('')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('textbox', { name: 'リストの名前' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '＋ リストを追加' })).toHaveFocus()

    expect(postCalls(fetchMock)).toHaveLength(0)
  })

  it('リストが 1 つもないボードでも、リストを追加すると「＋ 新規」を押せるようになる', async () => {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json({ lists: [], cards: [] })
      if (init?.method === 'POST')
        return Response.json({ id: 1, name: 'やること', position: 0 }, { status: 201 })
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: '＋ リストを追加' }))
    expect(screen.getByRole('button', { name: '＋ 新規' })).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox', { name: 'リストの名前' }), 'やること{Enter}')

    expect(await screen.findByRole('region', { name: 'やること' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '＋ 新規' })).toBeEnabled()
  })
})

describe('App（リストの名前を変える）', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** GET /api/board にはボードを、PATCH /api/lists/{id} には updateResponse を返す fetch の偽物 */
  function mockApi(updateResponse: (id: number, name: string) => Response) {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json(board)
      const match = /^\/api\/lists\/(\d+)$/.exec(input)
      if (match && init?.method === 'PATCH') {
        const { name } = JSON.parse(init.body as string) as { name: string }
        return updateResponse(Number(match[1]), name)
      }
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  const renamed = (id: number, name: string) =>
    Response.json(
      board.lists.map((l) => (l.id === id ? { ...l, name } : l)).find((l) => l.id === id),
    )

  function patchCalls(fetchMock: ReturnType<typeof mockApi>) {
    return fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH')
  }

  function listNames() {
    return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'))
  }

  async function startRename(listName: string) {
    render(<App />)
    const region = await screen.findByRole('region', { name: listName })
    await userEvent.click(within(region).getByRole('button', { name: listName }))
    return screen.getByRole('textbox', { name: 'リストの新しい名前' })
  }

  it('タイトルを押すと、今の名前が選ばれた入力欄に変わる', async () => {
    mockApi(renamed)

    const input = await startRename('作業中')

    expect(input).toHaveValue('作業中')
    expect(input).toHaveFocus()
    expect((input as HTMLInputElement).selectionStart).toBe(0)
    expect((input as HTMLInputElement).selectionEnd).toBe(3)
  })

  it('書き換えて Enter を押すと、前後の空白を取って送り、新しい名前を出す', async () => {
    const fetchMock = mockApi(renamed)

    const input = await startRename('作業中')
    await userEvent.clear(input)
    await userEvent.type(input, '  進行中  {Enter}')

    expect(listNames()).toEqual(['やること', '進行中', '完了'])
    expect(screen.getByRole('button', { name: '進行中' })).toHaveFocus()
    await vi.waitFor(() =>
      expect(patchCalls(fetchMock)).toEqual([
        [
          '/api/lists/2',
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: '進行中' }),
          },
        ],
      ]),
    )
    // カードはそのまま
    expect(
      within(screen.getByRole('region', { name: '進行中' }))
        .getAllByRole('article')
        .map((a) => a.querySelector('p')?.textContent),
    ).toEqual(['アプリを作る', 'API の設計を見直す'])
  })

  it('入力欄の外をクリックしても決定する', async () => {
    const fetchMock = mockApi(renamed)

    const input = await startRename('作業中')
    await userEvent.clear(input)
    await userEvent.type(input, '進行中')
    await userEvent.click(screen.getByRole('heading', { name: 'マイボード' }))

    expect(listNames()).toEqual(['やること', '進行中', '完了'])
    await vi.waitFor(() => expect(patchCalls(fetchMock)).toHaveLength(1))
  })

  it('Esc で、何も送らずに元の名前に戻す', async () => {
    const fetchMock = mockApi(renamed)

    const input = await startRename('作業中')
    await userEvent.clear(input)
    await userEvent.type(input, '進行中{Escape}')

    expect(listNames()).toEqual(['やること', '作業中', '完了'])
    expect(screen.getByRole('button', { name: '作業中' })).toHaveFocus()
    expect(patchCalls(fetchMock)).toHaveLength(0)
  })

  it('空にしたときと、変えていないときは、何も送らない', async () => {
    const fetchMock = mockApi(renamed)

    let input = await startRename('作業中')
    await userEvent.clear(input)
    await userEvent.type(input, '   {Enter}')
    expect(listNames()).toEqual(['やること', '作業中', '完了'])

    await userEvent.click(screen.getByRole('button', { name: '作業中' }))
    input = screen.getByRole('textbox', { name: 'リストの新しい名前' })
    await userEvent.type(input, '{Enter}')

    expect(listNames()).toEqual(['やること', '作業中', '完了'])
    expect(patchCalls(fetchMock)).toHaveLength(0)
  })

  it('保存できなかったら、メッセージを出してボードを読み込み直す', async () => {
    const fetchMock = mockApi(() =>
      Response.json({ message: '指定したリストが見つかりません' }, { status: 404 }),
    )

    const input = await startRename('作業中')
    await userEvent.clear(input)
    await userEvent.type(input, '進行中{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '指定したリストが見つかりません ボードを読み込み直しました。',
    )
    await vi.waitFor(() => expect(listNames()).toEqual(['やること', '作業中', '完了']))
    expect(fetchMock.mock.calls.filter(([input]) => input === '/api/board')).toHaveLength(2)
  })
})

describe('App（リストの削除）', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** GET /api/board にはボードを、DELETE /api/lists/{id} には deleteResponse を返す fetch の偽物 */
  function mockApi(deleteResponse: () => Response) {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json(board)
      if (input.startsWith('/api/lists/') && init?.method === 'DELETE') return deleteResponse()
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  function deleteCalls(fetchMock: ReturnType<typeof mockApi>) {
    return fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE')
  }

  function listNames() {
    return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'))
  }

  async function openConfirm(listName: string) {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: `「${listName}」を削除する` }))
    return screen.getByRole('alertdialog', { name: 'リストを削除しますか？' })
  }

  it('「×」を押すと、リストの名前と消えるカードの枚数を出して確認する（フォーカスは「キャンセル」）', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 204 }))

    const dialog = await openConfirm('やること')

    expect(dialog).toHaveAccessibleDescription(
      '「やること」を削除します。中のカード 3 枚も一緒に消えます。削除すると元に戻せません。',
    )
    expect(within(dialog).getByRole('button', { name: 'キャンセル' })).toHaveFocus()
    expect(deleteCalls(fetchMock)).toHaveLength(0)
  })

  it('カードがないリストでは、カードの枚数は出さない', async () => {
    mockApi(() => new Response(null, { status: 204 }))

    const dialog = await openConfirm('完了')

    expect(dialog).toHaveAccessibleDescription('「完了」を削除します。削除すると元に戻せません。')
  })

  it('「削除する」を押すと、サーバーで消してダイアログを閉じ、リストと中のカードを消す', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 204 }))

    const dialog = await openConfirm('やること')
    await userEvent.click(within(dialog).getByRole('button', { name: '削除する' }))

    expect(deleteCalls(fetchMock)).toEqual([['/api/lists/1', { method: 'DELETE' }]])
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(listNames()).toEqual(['作業中', '完了'])
    expect(screen.queryByRole('button', { name: '買い物に行く' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '＋ リストを追加' })).toHaveFocus()
  })

  it('「キャンセル」・Esc・外側のクリックで、何も送らずに閉じ、「×」にフォーカスを戻す', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 204 }))

    let dialog = await openConfirm('作業中')
    const deleteButton = screen.getByRole('button', { name: '「作業中」を削除する' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'キャンセル' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(deleteButton).toHaveFocus()

    await userEvent.click(deleteButton)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(deleteButton).toHaveFocus()

    await userEvent.click(deleteButton)
    dialog = screen.getByRole('alertdialog')
    await userEvent.click(dialog)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    expect(deleteCalls(fetchMock)).toHaveLength(0)
    expect(listNames()).toEqual(['やること', '作業中', '完了'])
  })

  it('消せなかったら、メッセージを出してリストを残す', async () => {
    mockApi(() => Response.json({ message: '指定したリストが見つかりません' }, { status: 404 }))

    const dialog = await openConfirm('作業中')
    await userEvent.click(within(dialog).getByRole('button', { name: '削除する' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      '指定したリストが見つかりません',
    )
    expect(within(dialog).getByRole('button', { name: '削除する' })).toBeEnabled()
    expect(listNames()).toEqual(['やること', '作業中', '完了'])
  })
})

describe('App（リストの「＋ カードを追加」）', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** GET /api/board にはボードを、POST /api/lists/{listId}/cards には createResponse を返す fetch の偽物 */
  function mockApi(createResponse: (listId: number, body: Record<string, unknown>) => Response) {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json(board)
      const match = /^\/api\/lists\/(\d+)\/cards$/.exec(input)
      if (match && init?.method === 'POST') {
        return createResponse(
          Number(match[1]),
          JSON.parse(init.body as string) as Record<string, unknown>,
        )
      }
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  function postCalls(fetchMock: ReturnType<typeof mockApi>) {
    return fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')
  }

  const created = (listId: number, body: Record<string, unknown>) =>
    Response.json(
      { id: 6, ...body, listId, position: board.cards.filter((c) => c.listId === listId).length },
      { status: 201 },
    )

  /** そのリストの「＋ カードを追加」ボタン */
  async function addButtonOf(listName: string) {
    const list = await screen.findByRole('region', { name: listName })
    return within(list).getByRole('button', { name: '＋ カードを追加' })
  }

  function cardTitlesOf(listName: string) {
    const list = screen.getByRole('region', { name: listName })
    return within(list)
      .getAllByRole('article')
      .map((card) => card.querySelector('button')?.textContent)
  }

  it('どのリストにも「＋ カードを追加」があり、押すと入力欄と「追加」に変わって入力欄にフォーカスが入る', async () => {
    mockApi(created)
    render(<App />)

    for (const name of ['やること', '作業中', '完了']) {
      expect(await addButtonOf(name)).toBeInTheDocument()
    }
    await userEvent.click(await addButtonOf('作業中'))

    const list = screen.getByRole('region', { name: '作業中' })
    expect(
      within(list).getByRole('textbox', { name: '「作業中」に追加するカードのタイトル' }),
    ).toHaveFocus()
    expect(within(list).getByRole('button', { name: '追加' })).toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: '＋ カードを追加' })).not.toBeInTheDocument()
  })

  it('入力して Enter を押すと、前後の空白を取って送り、そのリストの一番下に出して入力欄を閉じる', async () => {
    const fetchMock = mockApi(created)
    render(<App />)

    await userEvent.click(await addButtonOf('作業中'))
    await userEvent.type(
      screen.getByRole('textbox', { name: '「作業中」に追加するカードのタイトル' }),
      '  テストを書く  {Enter}',
    )

    expect(await screen.findByRole('button', { name: 'テストを書く' })).toBeInTheDocument()
    expect(cardTitlesOf('作業中')).toEqual(['アプリを作る', 'API の設計を見直す', 'テストを書く'])
    expect(postCalls(fetchMock)).toEqual([
      [
        '/api/lists/2/cards',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: 'テストを書く',
            description: null,
            priority: null,
            due: null,
            repeat: null,
          }),
        },
      ],
    ])

    // 入力欄は閉じて、「＋ カードを追加」にフォーカスが戻る
    expect(
      screen.queryByRole('textbox', { name: /に追加するカードのタイトル/ }),
    ).not.toBeInTheDocument()
    expect(await addButtonOf('作業中')).toHaveFocus()
  })

  it('優先度のボタンで選んだ優先度で作る。次に開いたときは「なし」に戻っている', async () => {
    const fetchMock = mockApi(created)
    render(<App />)

    await userEvent.click(await addButtonOf('作業中'))
    const list = screen.getByRole('region', { name: '作業中' })
    const group = within(list).getByRole('group', { name: '優先度' })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual(['なし', '高', '中', '低'])
    expect(within(group).getByRole('radio', { name: 'なし' })).toBeChecked()

    await userEvent.type(
      within(list).getByRole('textbox', { name: '「作業中」に追加するカードのタイトル' }),
      '急ぎの仕事',
    )
    await userEvent.click(within(group).getByRole('radio', { name: '高' }))
    expect(within(group).getByRole('radio', { name: '高' })).toBeChecked()
    expect(within(group).getByRole('radio', { name: 'なし' })).not.toBeChecked()
    await userEvent.click(within(list).getByRole('button', { name: '追加' }))

    const card = (await screen.findByRole('button', { name: '急ぎの仕事' })).closest('article')!
    expect(within(card).getByText('高')).toBeInTheDocument()
    const body = JSON.parse(postCalls(fetchMock)[0][1]?.body as string) as Record<string, unknown>
    expect(body).toEqual({
      text: '急ぎの仕事',
      description: null,
      priority: 'high',
      due: null,
      repeat: null,
    })

    await userEvent.click(await addButtonOf('作業中'))
    expect(
      within(screen.getByRole('region', { name: '作業中' })).getByRole('radio', { name: 'なし' }),
    ).toBeChecked()
  })

  it('繰り返しを「1日おき」にして作ると every_other_day で送り、カードに「↻ 1日おき」を出す。次に開くと「しない」に戻っている', async () => {
    const fetchMock = mockApi(created)
    render(<App />)

    await userEvent.click(await addButtonOf('やること'))
    const list = screen.getByRole('region', { name: 'やること' })
    await userEvent.keyboard('ストレッチ')
    await userEvent.click(within(list).getByRole('radio', { name: '1日おき' }))
    await userEvent.click(within(list).getByRole('button', { name: '追加' }))

    const card = (await screen.findByRole('button', { name: 'ストレッチ' })).closest('article')!
    expect(within(card).getByText('↻ 1日おき')).toBeInTheDocument()
    const body = JSON.parse(postCalls(fetchMock)[0][1]?.body as string) as Record<string, unknown>
    expect(body.repeat).toBe('every_other_day')

    await userEvent.click(await addButtonOf('やること'))
    expect(
      within(screen.getByRole('region', { name: 'やること' })).getByRole('radio', {
        name: 'しない',
      }),
    ).toBeChecked()
  })

  it('優先度はキーボードでも選べる（Tab でボタンに移り、矢印キーで選ぶ）', async () => {
    const fetchMock = mockApi(created)
    render(<App />)

    await userEvent.click(await addButtonOf('やること'))
    await userEvent.keyboard('買い物')
    await userEvent.tab()
    expect(screen.getByRole('radio', { name: 'なし' })).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}')
    expect(screen.getByRole('radio', { name: '中' })).toBeChecked()
    await userEvent.keyboard('{Enter}')

    expect(await screen.findByRole('button', { name: '買い物' })).toBeInTheDocument()
    const body = JSON.parse(postCalls(fetchMock)[0][1]?.body as string) as Record<string, unknown>
    expect(body.priority).toBe('medium')
  })

  it('「追加」ボタンでも作れる', async () => {
    mockApi(created)
    render(<App />)

    await userEvent.click(await addButtonOf('完了'))
    await userEvent.type(
      screen.getByRole('textbox', { name: '「完了」に追加するカードのタイトル' }),
      '振り返り',
    )
    await userEvent.click(screen.getByRole('button', { name: '追加' }))

    expect(await screen.findByRole('button', { name: '振り返り' })).toBeInTheDocument()
    expect(cardTitlesOf('完了')).toEqual(['振り返り'])
  })

  it('タイトルが空（空白だけ）なら送らずに、入力を促すメッセージを出す', async () => {
    const fetchMock = mockApi(created)
    render(<App />)

    await userEvent.click(await addButtonOf('やること'))
    const input = screen.getByRole('textbox', { name: '「やること」に追加するカードのタイトル' })
    await userEvent.type(input, '   {Enter}')

    expect(screen.getByRole('alert')).toHaveTextContent('タイトルを入力してください')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveFocus()
    expect(postCalls(fetchMock)).toHaveLength(0)
  })

  it('保存できなかったら、サーバーのメッセージを出して入力した文字を残す', async () => {
    mockApi(() => Response.json({ message: '指定したリストが見つかりません' }, { status: 404 }))
    render(<App />)

    await userEvent.click(await addButtonOf('やること'))
    const input = screen.getByRole('textbox', { name: '「やること」に追加するカードのタイトル' })
    await userEvent.type(input, '牛乳を買う{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent('指定したリストが見つかりません')
    expect(input).toHaveValue('牛乳を買う')
    expect(cardTitlesOf('やること')).toEqual(['買い物に行く', 'レポートを書く', '部屋の掃除'])
  })

  it('Esc で、何も送らずに閉じてボタンにフォーカスを戻す。開き直すと入力は消えている', async () => {
    const fetchMock = mockApi(created)
    render(<App />)

    await userEvent.click(await addButtonOf('やること'))
    await userEvent.type(
      screen.getByRole('textbox', { name: '「やること」に追加するカードのタイトル' }),
      '牛乳を買う',
    )
    await userEvent.keyboard('{Escape}')

    expect(
      screen.queryByRole('textbox', { name: /に追加するカードのタイトル/ }),
    ).not.toBeInTheDocument()
    expect(await addButtonOf('やること')).toHaveFocus()

    await userEvent.click(await addButtonOf('やること'))
    expect(
      screen.getByRole('textbox', { name: '「やること」に追加するカードのタイトル' }),
    ).toHaveValue('')
    expect(postCalls(fetchMock)).toHaveLength(0)
  })
})

describe('App（ダイアログの開き方）', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('3 つのダイアログはどれも showModal() で開き（後ろのボードを押せなくする）、閉じたら close() する', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(board)),
    )
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    const close = vi.spyOn(HTMLDialogElement.prototype, 'close')
    render(<App />)

    // DL-03 カードの新規登録フォーム
    await userEvent.click(await screen.findByRole('button', { name: '＋ 新規' }))
    expect(screen.getByRole('dialog', { name: 'カードを登録' })).toHaveAttribute('open')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // DL-02 カードの詳細ダイアログ
    await userEvent.click(screen.getByRole('button', { name: 'レポートを書く' }))
    expect(screen.getByRole('dialog', { name: 'レポートを書く' })).toHaveAttribute('open')
    await userEvent.click(screen.getByRole('button', { name: '閉じる' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // DL-01 リスト削除の確認ダイアログ
    await userEvent.click(screen.getByRole('button', { name: '「完了」を削除する' }))
    expect(screen.getByRole('alertdialog', { name: 'リストを削除しますか？' })).toHaveAttribute(
      'open',
    )
    await userEvent.click(screen.getByRole('button', { name: 'キャンセル' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    expect(showModal).toHaveBeenCalledTimes(3)
    expect(close).toHaveBeenCalledTimes(3)
  })
})

describe('App（文字の数のチェック）', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** GET /api/board にはボードを返し、POST・PATCH は送られた内容をそのまま保存したことにする fetch の偽物 */
  function mockApi() {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input === '/api/board') return Response.json(board)
      const body = JSON.parse(init?.body as string) as Record<string, unknown>
      const cardMatch = /^\/api\/lists\/(\d+)\/cards$/.exec(input)
      if (cardMatch && init?.method === 'POST') {
        return Response.json(
          { id: 99, listId: Number(cardMatch[1]), position: 3, ...body },
          { status: 201 },
        )
      }
      if (input === '/api/lists' && init?.method === 'POST') {
        return Response.json({ id: 4, position: 3, ...body }, { status: 201 })
      }
      const listMatch = /^\/api\/lists\/(\d+)$/.exec(input)
      if (listMatch && init?.method === 'PATCH') {
        return Response.json({ id: Number(listMatch[1]), position: 0, ...body })
      }
      throw new Error(`想定していない呼び出し: ${input}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  function sentCalls(fetchMock: ReturnType<typeof mockApi>) {
    return fetchMock.mock.calls.filter(([, init]) => init?.method !== undefined)
  }

  /** 入力欄の中身を text に置き換える（長い文字は 1 文字ずつ打つと遅いので、貼り付ける） */
  async function replaceText(input: HTMLElement, text: string) {
    await userEvent.clear(input)
    await userEvent.click(input)
    await userEvent.paste(text)
  }

  it('新規登録フォーム：絵文字 500 文字のタイトルは送れる。501 文字なら送らずにメッセージを出す', async () => {
    const fetchMock = mockApi()
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: '＋ 新規' }))
    const dialog = screen.getByRole('dialog', { name: 'カードを登録' })
    const title = within(dialog).getByRole('textbox', { name: 'タイトル（必須）' })

    await replaceText(title, '😀'.repeat(501))
    await userEvent.click(within(dialog).getByRole('button', { name: '登録' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'タイトルは500文字以内で入力してください',
    )
    expect(title).toHaveAttribute('aria-invalid', 'true')
    expect(sentCalls(fetchMock)).toHaveLength(0)

    // 前後の空白は数えない
    await replaceText(title, `  ${'😀'.repeat(500)}  `)
    await userEvent.click(within(dialog).getByRole('button', { name: '登録' }))
    expect(await screen.findByRole('button', { name: '😀'.repeat(500) })).toBeInTheDocument()
    expect(sentCalls(fetchMock)).toHaveLength(1)
  })

  it('新規登録フォーム：詳細が 2000 文字より長ければ、送らずに詳細の欄を赤くする', async () => {
    const fetchMock = mockApi()
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: '＋ 新規' }))
    const dialog = screen.getByRole('dialog', { name: 'カードを登録' })

    await userEvent.type(within(dialog).getByRole('textbox', { name: 'タイトル（必須）' }), '散歩')
    const description = within(dialog).getByRole('textbox', { name: '詳細' })
    await replaceText(description, 'あ'.repeat(2001))
    await userEvent.click(within(dialog).getByRole('button', { name: '登録' }))

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      '詳細は2000文字以内で入力してください',
    )
    expect(description).toHaveAttribute('aria-invalid', 'true')
    expect(sentCalls(fetchMock)).toHaveLength(0)
  })

  it('リストの「＋ カードを追加」：501 文字なら送らずにメッセージを出す', async () => {
    const fetchMock = mockApi()
    render(<App />)
    const list = await screen.findByRole('region', { name: 'やること' })
    await userEvent.click(within(list).getByRole('button', { name: '＋ カードを追加' }))
    const input = within(list).getByRole('textbox', {
      name: '「やること」に追加するカードのタイトル',
    })

    await replaceText(input, 'あ'.repeat(501))
    await userEvent.keyboard('{Enter}')

    expect(within(list).getByRole('alert')).toHaveTextContent(
      'タイトルは500文字以内で入力してください',
    )
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(sentCalls(fetchMock)).toHaveLength(0)
  })

  it('「＋ リストを追加」：絵文字 100 文字は送れる。101 文字なら送らずにメッセージを出す', async () => {
    const fetchMock = mockApi()
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: '＋ リストを追加' }))
    const input = screen.getByRole('textbox', { name: 'リストの名前' })

    await replaceText(input, '😀'.repeat(101))
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'リストの名前は100文字以内で入力してください',
    )
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(sentCalls(fetchMock)).toHaveLength(0)

    await replaceText(input, '😀'.repeat(100))
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('region', { name: '😀'.repeat(100) })).toBeInTheDocument()
  })

  it('リストの名前の書き換え：100 文字より長ければ送らずにメッセージを出し、入力欄のままにする。Esc で取り消せる', async () => {
    const fetchMock = mockApi()
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'やること' }))
    const input = screen.getByRole('textbox', { name: 'リストの新しい名前' })

    await replaceText(input, 'あ'.repeat(101))
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'リストの名前は100文字以内で入力してください',
    )
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveFocus()
    expect(sentCalls(fetchMock)).toHaveLength(0)

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('textbox', { name: 'リストの新しい名前' })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'やること' })).toHaveFocus()
    expect(sentCalls(fetchMock)).toHaveLength(0)
  })
})
