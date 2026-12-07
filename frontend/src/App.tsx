import { useEffect, useRef, useState } from 'react'
import { fetchBoard } from './api/board'
import { createCard, updateCard } from './api/cards'
import styles from './App.module.css'
import { toDateString } from './board/cardBadges'
import { Board } from './components/Board'
import { CardDetailDialog } from './components/CardDetailDialog'
import { Header } from './components/Header'
import { NewCardDialog } from './components/NewCardDialog'
import type { Board as BoardData, Card, CardInput } from './types'

/** 読み込みの状態。読み込み中・失敗・成功のどれか */
type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; board: BoardData }

/**
 * アプリ全体の入口（SC-01 ボード画面）。
 * 画面を開いたら GET /api/board でリストとカードを読み込み、ボードとして表示する（UC-01 ボードを見る）。
 * 「＋ 新規」から登録フォームを開き、カードをサーバー（データベース）に保存する（UC-02 カードを追加する）。
 * カードを押すと、そのカードの詳細ダイアログを開く（DL-02）。そこで書き換えて保存できる（UC-08 カードを編集する）。
 */
function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  // 「再読み込み」を押すたびに 1 増やし、読み込みをやり直すきっかけにする
  const [reloadCount, setReloadCount] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const newButtonRef = useRef<HTMLButtonElement>(null)
  // 詳細ダイアログで見ているカードの id。カードそのものではなく id を持ち、表示するときにボードから探す
  const [detailCardId, setDetailCardId] = useState<number | null>(null)
  // 詳細ダイアログを開いたカードのボタン。閉じたらここにフォーカスを戻す
  const detailOpenerRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    // 画面が消えたあと（開発中の StrictMode で 2 回動いたときなど）に届いた結果は使わない
    let ignore = false
    fetchBoard()
      .then((board) => {
        if (!ignore) setState({ status: 'success', board })
      })
      .catch((error: unknown) => {
        if (ignore) return
        const message = error instanceof Error ? error.message : 'ボードを読み込めませんでした。'
        setState({ status: 'error', message })
      })
    return () => {
      ignore = true
    }
  }, [reloadCount])

  function reload() {
    setState({ status: 'loading' })
    setReloadCount((count) => count + 1)
  }

  function closeDialog() {
    setDialogOpen(false)
    // フォームを閉じたら、フォーカスを「＋ 新規」ボタンに戻す
    newButtonRef.current?.focus()
  }

  function openCardDetail(card: Card, opener: HTMLButtonElement) {
    detailOpenerRef.current = opener
    setDetailCardId(card.id)
  }

  function closeCardDetail() {
    setDetailCardId(null)
    detailOpenerRef.current?.focus()
    detailOpenerRef.current = null
  }

  /**
   * カードをサーバーに保存し、保存できたらボードに足してフォームを閉じる。
   * 失敗したときは Error をそのまま投げ、フォームにメッセージを出す（入力した内容は残る）。
   */
  async function addCard(listId: number, card: CardInput) {
    const saved = await createCard(listId, card)
    // サーバーはリストの一番下に作るので、カードの配列の最後に足せば、そのリストの一番下に出る
    setState((prev) =>
      prev.status === 'success'
        ? { status: 'success', board: { ...prev.board, cards: [...prev.board.cards, saved] } }
        : prev,
    )
    closeDialog()
  }

  /**
   * 詳細ダイアログで書き換えたカードをサーバーに保存し、保存できたらボードのカードを新しい内容に置き換える。
   * 失敗したときは Error をそのまま投げ、ダイアログにメッセージを出す（入力した内容は残る）。
   */
  async function saveCard(id: number, card: CardInput) {
    const saved = await updateCard(id, card)
    setState((prev) =>
      prev.status === 'success'
        ? {
            status: 'success',
            board: {
              ...prev.board,
              cards: prev.board.cards.map((c) => (c.id === saved.id ? saved : c)),
            },
          }
        : prev,
    )
  }

  const detailCard =
    state.status === 'success' && detailCardId !== null
      ? state.board.cards.find((card) => card.id === detailCardId)
      : undefined
  const detailList =
    state.status === 'success' && detailCard
      ? state.board.lists.find((list) => list.id === detailCard.listId)
      : undefined

  return (
    <>
      <Header
        newButtonRef={newButtonRef}
        // ボードを読み込むまでと、登録先のリストが 1 つもないときは押せない
        onNewCard={
          state.status === 'success' && state.board.lists.length > 0
            ? () => setDialogOpen(true)
            : undefined
        }
      />
      {state.status === 'loading' && <p className={styles.message}>読み込み中…</p>}
      {state.status === 'error' && (
        <div className={styles.error} role="alert">
          <p className={styles.errorText}>{state.message}</p>
          <button type="button" className={styles.reloadButton} onClick={reload}>
            再読み込み
          </button>
        </div>
      )}
      {state.status === 'success' && <Board board={state.board} onOpenCard={openCardDetail} />}
      {dialogOpen && state.status === 'success' && (
        <NewCardDialog lists={state.board.lists} onSubmit={addCard} onCancel={closeDialog} />
      )}
      {detailCard && (
        <CardDetailDialog
          card={detailCard}
          listName={detailList?.name ?? ''}
          today={toDateString(new Date())}
          onSave={(card) => saveCard(detailCard.id, card)}
          onClose={closeCardDetail}
        />
      )}
    </>
  )
}

export default App
