import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { fetchBoard } from './api/board'
import { createList, deleteList, updateList } from './api/lists'
import { createCard, deleteCard, moveCard, reorderCards, updateCard } from './api/cards'
import styles from './App.module.css'
import { toDateString } from './board/cardBadges'
import { moveCardLocally, removeCardLocally, replaceListCards } from './board/moveCards'
import { sortCards, type SortKey } from './board/sortCards'
import { Board } from './components/Board'
import { CardDetailDialog } from './components/CardDetailDialog'
import { DeleteListDialog } from './components/DeleteListDialog'
import { Header } from './components/Header'
import { NewCardDialog } from './components/NewCardDialog'
import type { Board as BoardData, BoardList, Card, CardInput } from './types'

/** 読み込みの状態。読み込み中・失敗・成功のどれか */
type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; board: BoardData }

/**
 * アプリ全体の入口（SC-01 ボード画面）。
 * 画面を開いたら GET /api/board でリストとカードを読み込み、ボードとして表示する（UC-01 ボードを見る）。
 * リストの「＋ カードを追加」か、「＋ 新規」から開く登録フォームで、カードをサーバー（データベース）に保存する（UC-02 カードを追加する）。
 * カードを押すと、そのカードの詳細ダイアログを開く（DL-02）。そこで書き換えて保存したり（UC-08 カードを編集する）、
 * 別のリストへ移したり（UC-04 カードを移動する）、確認してから消したりできる（UC-03 カードを削除する）。
 * ボードの一番右の「＋ リストを追加」から、リストを増やせる（UC-05 リストを追加する）。
 * リストのタイトルを押すと、名前を変えられる（UC-06 リストの名前を変える）。
 * リストの「×」から、確認してリストを中のカードごと消せる（UC-07 リストを削除する）。
 * カードはドラッグ＆ドロップでも移せる。リストの「⇅」から、優先順位順・期限順に並べ直せる（UC-09 カードを並び替える）。
 */
function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  // 「再読み込み」を押すたびに 1 増やし、読み込みをやり直すきっかけにする
  const [reloadCount, setReloadCount] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const newButtonRef = useRef<HTMLButtonElement>(null)
  // 詳細ダイアログで見ているカードの id。カードそのものではなく id を持ち、表示するときにボードから探す
  const [detailCardId, setDetailCardId] = useState<number | null>(null)
  // 削除の確認ダイアログ（DL-01）を出しているリストの id
  const [deleteListId, setDeleteListId] = useState<number | null>(null)
  // ドラッグ＆ドロップ・並び替え・リスト名の変更の保存に失敗したときに、ボードの上に出すメッセージ
  const [notice, setNotice] = useState<string | null>(null)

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

  /** ボードのカードを書き換える（読み込めているときだけ） */
  function updateCards(update: (cards: Card[]) => Card[]) {
    setState((prev) =>
      prev.status === 'success'
        ? { status: 'success', board: { ...prev.board, cards: update(prev.board.cards) } }
        : prev,
    )
  }

  /**
   * 表示したまま、ボードをサーバーから読み込み直す（「読み込み中…」は出さない）。
   * 保存に失敗して、画面とデータベースの中身がずれたかもしれないときに使う。
   */
  function refreshBoard() {
    fetchBoard()
      .then((board) => setState({ status: 'success', board }))
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'ボードを読み込めませんでした。'
        setState({ status: 'error', message })
      })
  }

  /**
   * ダイアログを画面から消してから、フォーカスを移す。
   * ダイアログ（showModal() で開く <dialog>）が開いている間は、後ろのボタンにフォーカスを移せないため、
   * flushSync で先にダイアログを消す（消すと閉じる）。
   */
  function closeDialogThenFocus(close: () => void, focus: () => void) {
    flushSync(close)
    focus()
  }

  function closeDialog() {
    // フォームを閉じたら、フォーカスを「＋ 新規」ボタンに戻す
    closeDialogThenFocus(
      () => setDialogOpen(false),
      () => newButtonRef.current?.focus(),
    )
  }

  function openCardDetail(card: Card) {
    setDetailCardId(card.id)
  }

  function closeCardDetail() {
    // 閉じたら、そのカードのボタンにフォーカスを戻す。
    // ダイアログの中でカードを別のリストへ移していると、ボタンが作り直されているので、id で探す
    const cardId = detailCardId
    closeDialogThenFocus(
      () => setDetailCardId(null),
      () => document.querySelector<HTMLElement>(`[data-card-id="${cardId}"]`)?.focus(),
    )
  }

  /**
   * カードをサーバーに保存し、保存できたらボードのそのリストの一番下に足す（UC-02 カードを追加する）。
   * リストの「＋ カードを追加」から呼ぶ。失敗したときは Error をそのまま投げ、フォームにメッセージを出す（入力した内容は残る）。
   */
  async function addCard(listId: number, card: CardInput) {
    const saved = await createCard(listId, card)
    // サーバーはリストの一番下に作るので、カードの配列の最後に足せば、そのリストの一番下に出る
    updateCards((cards) => [...cards, saved])
  }

  /**
   * 新規登録フォーム（DL-03）の「登録」。カードを保存し、保存できたらボードに足してフォームを閉じる。
   * 失敗したときは Error をそのまま投げ、フォームにメッセージを出す（入力した内容は残る）。
   */
  async function addCardFromDialog(listId: number, card: CardInput) {
    await addCard(listId, card)
    closeDialog()
  }

  /**
   * 詳細ダイアログで書き換えたカードをサーバーに保存し、保存できたらボードのカードを新しい内容に置き換える。
   * 失敗したときは Error をそのまま投げ、ダイアログにメッセージを出す（入力した内容は残る）。
   */
  async function saveCard(id: number, card: CardInput) {
    const saved = await updateCard(id, card)
    updateCards((cards) => cards.map((c) => (c.id === saved.id ? saved : c)))
  }

  /**
   * カードを別のリストの一番下へ移し、保存できたら、移動元と移動先のリストのカードをサーバーが返した並びに置き換える。
   * 同じリストを指定したときは何もしない。失敗したときは Error をそのまま投げ、ダイアログにメッセージを出す。
   */
  async function moveCardToList(card: Card, listId: number) {
    if (state.status !== 'success' || card.listId === listId) return
    // 一番下 = 移動先のリストに今あるカードの数
    const position = state.board.cards.filter((c) => c.listId === listId).length
    const moved = await moveCard(card.id, listId, position)
    updateCards((cards) => replaceListCards(cards, [card.listId, listId], moved))
  }

  /**
   * ドラッグ＆ドロップで動かしたカードを保存する（UC-04 カードを移動する）。
   * 先に画面を書き換えてから保存する（docs/screens.md 3-2）。保存できたら、サーバーが返した並びにそろえる。
   * 保存できなかったら、メッセージを出してボードを読み込み直す（画面をデータベースの中身に戻す）。
   */
  async function moveCardByDrag(card: Card, listId: number, position: number) {
    setNotice(null)
    updateCards((cards) => moveCardLocally(cards, card.id, listId, position))
    try {
      const moved = await moveCard(card.id, listId, position)
      updateCards((cards) => replaceListCards(cards, [card.listId, listId], moved))
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'カードを移動できませんでした。'
      setNotice(`${message} ボードを読み込み直しました。`)
      refreshBoard()
    }
  }

  /**
   * リストをサーバーに保存し、保存できたらボードの一番右に足す（UC-05 リストを追加する）。
   * 失敗したときは Error をそのまま投げ、フォームにメッセージを出す（入力した名前は残る）。
   */
  async function addList(name: string) {
    const saved = await createList(name)
    setState((prev) =>
      prev.status === 'success'
        ? { status: 'success', board: { ...prev.board, lists: [...prev.board.lists, saved] } }
        : prev,
    )
  }

  /** ボードのリストを書き換える（読み込めているときだけ） */
  function updateLists(update: (lists: BoardList[]) => BoardList[]) {
    setState((prev) =>
      prev.status === 'success'
        ? { status: 'success', board: { ...prev.board, lists: update(prev.board.lists) } }
        : prev,
    )
  }

  /**
   * リストの名前を変えて保存する（UC-06 リストの名前を変える）。
   * 先に画面を書き換えてから保存する（docs/screens.md 3-2）。保存できたら、サーバーが返したリストにそろえる。
   * 保存できなかったら、メッセージを出してボードを読み込み直す（画面をデータベースの中身に戻す）。
   */
  async function renameList(listId: number, name: string) {
    setNotice(null)
    updateLists((lists) => lists.map((l) => (l.id === listId ? { ...l, name } : l)))
    try {
      const saved = await updateList(listId, name)
      updateLists((lists) => lists.map((l) => (l.id === saved.id ? saved : l)))
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'リストの名前を変えられませんでした。'
      setNotice(`${message} ボードを読み込み直しました。`)
      refreshBoard()
    }
  }

  /** リスト削除の確認ダイアログを、何もせずに閉じる。押した「×」にフォーカスを戻す */
  function cancelDeleteList() {
    const listId = deleteListId
    closeDialogThenFocus(
      () => setDeleteListId(null),
      () => document.querySelector<HTMLElement>(`[data-delete-list-id="${listId}"]`)?.focus(),
    )
  }

  /**
   * 確認ダイアログで「削除する」を押したとき（UC-07 リストを削除する）。
   * リストをサーバーで中のカードごと消し、消せたらボードからリストとそのカードを消して、残りのリストを左に詰める。
   * 消したリストにはフォーカスを戻せないので、「＋ リストを追加」ボタンにフォーカスを移す。
   * 失敗したときは Error をそのまま投げ、ダイアログにメッセージを出す（リストは残る）。
   */
  async function removeList(listId: number) {
    await deleteList(listId)
    closeDialogThenFocus(
      () => {
        setState((prev) =>
          prev.status === 'success'
            ? {
                status: 'success',
                board: {
                  lists: prev.board.lists
                    .filter((l) => l.id !== listId)
                    .map((l, position) => ({ ...l, position })),
                  cards: prev.board.cards.filter((c) => c.listId !== listId),
                },
              }
            : prev,
        )
        setDeleteListId(null)
      },
      () => document.querySelector<HTMLElement>('[data-add-list-button]')?.focus(),
    )
  }

  /**
   * リストのカードを、選んだ並べ方で並べ直して保存する（UC-09 カードを並び替える）。
   * 先に画面を書き換えてから保存する（docs/screens.md 3-2）。保存できたら、サーバーが返した並びにそろえる。
   * 並べ直しても順番が変わらないときは、何も送らない。
   * 保存できなかったら、メッセージを出してボードを読み込み直す（画面をデータベースの中身に戻す）。
   */
  async function sortListCards(listId: number, key: SortKey) {
    if (state.status !== 'success') return
    const listCards = state.board.cards.filter((c) => c.listId === listId)
    const sorted = sortCards(listCards, key)
    if (sorted.every((card, i) => card.id === listCards[i].id)) return

    setNotice(null)
    const renumbered = sorted.map((card, position) => ({ ...card, position }))
    updateCards((cards) => replaceListCards(cards, [listId], renumbered))
    try {
      const saved = await reorderCards(
        listId,
        sorted.map((card) => card.id),
      )
      updateCards((cards) => replaceListCards(cards, [listId], saved))
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'カードを並び替えられませんでした。'
      setNotice(`${message} ボードを読み込み直しました。`)
      refreshBoard()
    }
  }

  /**
   * 詳細ダイアログの削除の確認で「削除する」を押したとき。カードをサーバーで消し、消せたらボードから消してダイアログを閉じる。
   * 消したカードにはフォーカスを戻せないので、「＋ 新規」ボタンにフォーカスを移す。
   * 失敗したときは Error をそのまま投げ、ダイアログにメッセージを出す（カードは残る）。
   */
  async function removeCard(id: number) {
    await deleteCard(id)
    closeDialogThenFocus(
      () => {
        updateCards((cards) => removeCardLocally(cards, id))
        setDetailCardId(null)
      },
      () => newButtonRef.current?.focus(),
    )
  }

  /**
   * 詳細ダイアログの編集の「保存」。内容を書き換えて保存し、リストが変わっていればそのリストの一番下へ移す。
   * 失敗したときは Error をそのまま投げ、ダイアログにメッセージを出す（入力した内容は残る）。
   */
  async function saveCardAndMove(card: Card, input: CardInput, listId: number) {
    await saveCard(card.id, input)
    await moveCardToList(card, listId)
  }

  const listToDelete =
    state.status === 'success' && deleteListId !== null
      ? state.board.lists.find((list) => list.id === deleteListId)
      : undefined

  const detailCard =
    state.status === 'success' && detailCardId !== null
      ? state.board.cards.find((card) => card.id === detailCardId)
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
      {state.status === 'success' && notice && (
        <div className={styles.error} role="alert">
          <p className={styles.errorText}>{notice}</p>
          <button type="button" className={styles.reloadButton} onClick={() => setNotice(null)}>
            閉じる
          </button>
        </div>
      )}
      {state.status === 'success' && (
        <Board
          board={state.board}
          onOpenCard={openCardDetail}
          // どちらも失敗したときは中でメッセージを出すので、終わるのを待たない
          onMoveCard={(card, listId, position) => void moveCardByDrag(card, listId, position)}
          onSortCards={(listId, key) => void sortListCards(listId, key)}
          onAddList={addList}
          onRenameList={(listId, name) => void renameList(listId, name)}
          onDeleteList={(list) => setDeleteListId(list.id)}
          onAddCard={addCard}
        />
      )}
      {dialogOpen && state.status === 'success' && (
        <NewCardDialog
          lists={state.board.lists}
          onSubmit={addCardFromDialog}
          onCancel={closeDialog}
        />
      )}
      {listToDelete && state.status === 'success' && (
        <DeleteListDialog
          list={listToDelete}
          cardCount={state.board.cards.filter((c) => c.listId === listToDelete.id).length}
          onDelete={() => removeList(listToDelete.id)}
          onCancel={cancelDeleteList}
        />
      )}
      {detailCard && (
        <CardDetailDialog
          card={detailCard}
          lists={state.status === 'success' ? state.board.lists : []}
          today={toDateString(new Date())}
          onSave={(input, listId) => saveCardAndMove(detailCard, input, listId)}
          onMove={(listId) => moveCardToList(detailCard, listId)}
          onDelete={() => removeCard(detailCard.id)}
          onClose={closeCardDetail}
        />
      )}
    </>
  )
}

export default App
