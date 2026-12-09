import { useEffect, useState } from 'react'
import { fetchBoard } from '../api/board'
import { createCard, deleteCard, moveCard, reorderCards, updateCard } from '../api/cards'
import { createList, deleteList, reorderLists, updateList } from '../api/lists'
import { moveCardLocally, removeCardLocally, replaceListCards } from '../board/moveCards'
import { moveListLocally } from '../board/moveLists'
import { sortCards, type SortKey } from '../board/sortCards'
import type { Board, BoardList, Card, CardInput } from '../types'

/** 読み込みの状態。読み込み中・失敗・成功のどれか */
export type LoadState =
  { status: 'loading' } | { status: 'error'; message: string } | { status: 'success'; board: Board }

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

/**
 * ボードのデータ（リストとカード）を持ち、サーバー（API）とのやりとりをまとめたフック。
 * 画面を開いたら GET /api/board で読み込む（UC-01 ボードを見る）。
 *
 * 保存の仕方は 2 通りある。
 * - フォーム・ダイアログから呼ぶもの（addCard・saveCard・moveCardToList・addList・deleteList・deleteCard）：
 *   保存できてから画面を書き換える。失敗したときは Error をそのまま投げ、呼んだ側がメッセージを出す（入力は残る）
 * - ボードの上の操作（moveCardByDrag・moveListByDrag・sortListCards・renameList）：先に画面を書き換えてから保存する（docs/screens.md 3-2）。
 *   失敗したときは notice にメッセージを入れ、ボードを読み込み直す（画面をデータベースの中身に戻す）
 */
export function useBoard() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  // 「再読み込み」を押すたびに 1 増やし、読み込みをやり直すきっかけにする
  const [reloadCount, setReloadCount] = useState(0)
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
        if (!ignore) {
          setState({
            status: 'error',
            message: errorMessage(error, 'ボードを読み込めませんでした。'),
          })
        }
      })
    return () => {
      ignore = true
    }
  }, [reloadCount])

  /** 「読み込み中…」を出して、ボードを読み込み直す */
  function reload() {
    setState({ status: 'loading' })
    setReloadCount((count) => count + 1)
  }

  /** 表示したまま、ボードをサーバーから読み込み直す（「読み込み中…」は出さない） */
  function refreshBoard() {
    fetchBoard()
      .then((board) => setState({ status: 'success', board }))
      .catch((error: unknown) => {
        setState({
          status: 'error',
          message: errorMessage(error, 'ボードを読み込めませんでした。'),
        })
      })
  }

  /** 保存に失敗したことをボードの上に出し、ボードを読み込み直す */
  function failAndRefresh(error: unknown, fallback: string) {
    setNotice(`${errorMessage(error, fallback)} ボードを読み込み直しました。`)
    refreshBoard()
  }

  /** ボードを書き換える（読み込めているときだけ） */
  function updateBoard(update: (board: Board) => Board) {
    setState((prev) =>
      prev.status === 'success' ? { status: 'success', board: update(prev.board) } : prev,
    )
  }

  function updateCards(update: (cards: Card[]) => Card[]) {
    updateBoard((board) => ({ ...board, cards: update(board.cards) }))
  }

  function updateLists(update: (lists: BoardList[]) => BoardList[]) {
    updateBoard((board) => ({ ...board, lists: update(board.lists) }))
  }

  /** カードを保存し、そのリストの一番下に足す（UC-02 カードを追加する） */
  async function addCard(listId: number, card: CardInput) {
    const saved = await createCard(listId, card)
    // サーバーはリストの一番下に作るので、カードの配列の最後に足せば、そのリストの一番下に出る
    updateCards((cards) => [...cards, saved])
  }

  /**
   * カードを別のリストの一番下へ移し（UC-04 カードを移動する）、移動元と移動先のリストのカードをサーバーが返した並びに置き換える。
   * 同じリストを指定したときは何もしない。
   */
  async function moveCardToList(card: Card, listId: number) {
    if (state.status !== 'success' || card.listId === listId) return
    // 一番下 = 移動先のリストに今あるカードの数
    const position = state.board.cards.filter((c) => c.listId === listId).length
    const moved = await moveCard(card.id, listId, position)
    updateCards((cards) => replaceListCards(cards, [card.listId, listId], moved))
  }

  /**
   * カードの内容を書き換えて保存し（UC-08 カードを編集する）、リストが変わっていればそのリストの一番下へ移す。
   */
  async function saveCard(card: Card, input: CardInput, listId: number) {
    const saved = await updateCard(card.id, input)
    updateCards((cards) => cards.map((c) => (c.id === saved.id ? saved : c)))
    await moveCardToList(card, listId)
  }

  /** カードを消す（UC-03 カードを削除する） */
  async function removeCard(id: number) {
    await deleteCard(id)
    updateCards((cards) => removeCardLocally(cards, id))
  }

  /** ドラッグ＆ドロップで動かしたカードを保存する（UC-04 カードを移動する） */
  async function moveCardByDrag(card: Card, listId: number, position: number) {
    setNotice(null)
    updateCards((cards) => moveCardLocally(cards, card.id, listId, position))
    try {
      const moved = await moveCard(card.id, listId, position)
      updateCards((cards) => replaceListCards(cards, [card.listId, listId], moved))
    } catch (e: unknown) {
      failAndRefresh(e, 'カードを移動できませんでした。')
    }
  }

  /**
   * リストのカードを、選んだ並べ方で並べ直して保存する（UC-09 カードを並び替える）。
   * 並べ直しても順番が変わらないときは、何も送らない。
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
      failAndRefresh(e, 'カードを並び替えられませんでした。')
    }
  }

  /** リストを保存し、ボードの一番右に足す（UC-05 リストを追加する） */
  async function addList(name: string) {
    const saved = await createList(name)
    updateLists((lists) => [...lists, saved])
  }

  /** リストの名前を変えて保存する（UC-06 リストの名前を変える） */
  async function renameList(listId: number, name: string) {
    setNotice(null)
    updateLists((lists) => lists.map((l) => (l.id === listId ? { ...l, name } : l)))
    try {
      const saved = await updateList(listId, name)
      updateLists((lists) => lists.map((l) => (l.id === saved.id ? saved : l)))
    } catch (e: unknown) {
      failAndRefresh(e, 'リストの名前を変えられませんでした。')
    }
  }

  /** ドラッグ＆ドロップで動かしたリストを、position の場所へ移して保存する（UC-11 リストを並べ替える） */
  async function moveListByDrag(listId: number, position: number) {
    if (state.status !== 'success') return
    const moved = moveListLocally(state.board.lists, listId, position)
    setNotice(null)
    updateLists(() => moved)
    try {
      const saved = await reorderLists(moved.map((list) => list.id))
      updateLists(() => saved)
    } catch (e: unknown) {
      failAndRefresh(e, 'リストを並べ替えられませんでした。')
    }
  }

  /** リストを中のカードごと消し、残りのリストを左に詰める（UC-07 リストを削除する） */
  async function removeList(listId: number) {
    await deleteList(listId)
    updateBoard((board) => ({
      lists: board.lists.filter((l) => l.id !== listId).map((l, position) => ({ ...l, position })),
      cards: board.cards.filter((c) => c.listId !== listId),
    }))
  }

  return {
    state,
    notice,
    dismissNotice: () => setNotice(null),
    reload,
    addCard,
    saveCard,
    moveCardToList,
    removeCard,
    moveCardByDrag,
    sortListCards,
    addList,
    renameList,
    moveListByDrag,
    removeList,
  }
}
