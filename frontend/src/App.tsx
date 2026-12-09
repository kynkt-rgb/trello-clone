import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import styles from './App.module.css'
import { toDateString } from './board/cardBadges'
import { Board } from './components/Board'
import { CardDetailDialog } from './components/CardDetailDialog'
import { DeleteListDialog } from './components/DeleteListDialog'
import { Header } from './components/Header'
import { NewCardDialog } from './components/NewCardDialog'
import { useBoard } from './hooks/useBoard'
import { useFocusTargets } from './hooks/useFocusTargets'
import type { Card, CardInput } from './types'

/**
 * アプリ全体の入口（SC-01 ボード画面）。
 * ボードのデータとサーバーとのやりとりは useBoard が持ち、ここではダイアログの開け閉めと、閉じたあとのフォーカスの移動を受け持つ。
 *
 * - 画面を開いたら、リストとカードを読み込んでボードとして表示する（UC-01 ボードを見る）
 * - リストの「＋ カードを追加」か、「＋ 新規」から開く登録フォームでカードを作る（UC-02 カードを追加する）
 * - カードを押すと詳細ダイアログを開く（DL-02）。書き換えて保存したり（UC-08）、別のリストへ移したり（UC-04）、
 *   確認してから消したりできる（UC-03）
 * - 「＋ リストを追加」でリストを増やし（UC-05）、タイトルを押して名前を変え（UC-06）、「×」から確認して消せる（UC-07）
 * - カードはドラッグ＆ドロップでも移せる。リストの「⇅」から、優先順位順・期限順に並べ直せる（UC-09）
 */
function App() {
  const board = useBoard()
  const { state } = board
  const focusTargets = useFocusTargets()
  const newButtonRef = useRef<HTMLButtonElement>(null)
  // 新規登録フォーム（DL-03）を開いているか
  const [newCardOpen, setNewCardOpen] = useState(false)
  // 詳細ダイアログで見ているカードの id。カードそのものではなく id を持ち、表示するときにボードから探す
  const [detailCardId, setDetailCardId] = useState<number | null>(null)
  // 削除の確認ダイアログ（DL-01）を出しているリストの id
  const [deleteListId, setDeleteListId] = useState<number | null>(null)

  /**
   * ダイアログを画面から消してから、フォーカスを移す。
   * ダイアログ（showModal() で開く <dialog>）が開いている間は、後ろのボタンにフォーカスを移せないため、
   * flushSync で先にダイアログを消す（消すと閉じる）。
   */
  function closeDialogThenFocus(close: () => void, focus: () => void) {
    flushSync(close)
    focus()
  }

  /** 新規登録フォームを閉じて、「＋ 新規」ボタンにフォーカスを戻す */
  function closeNewCard() {
    closeDialogThenFocus(
      () => setNewCardOpen(false),
      () => newButtonRef.current?.focus(),
    )
  }

  /** 新規登録フォームの「登録」。保存できたらフォームを閉じる。失敗したら Error を投げ、フォームにメッセージを出す */
  async function addCardFromDialog(listId: number, card: CardInput) {
    await board.addCard(listId, card)
    closeNewCard()
  }

  function openCardDetail(card: Card) {
    setDetailCardId(card.id)
  }

  /**
   * 詳細ダイアログを閉じて、そのカードのボタンにフォーカスを戻す。
   * ダイアログの中でカードを別のリストへ移していても、ボタンは id で覚えているので戻せる。
   */
  function closeCardDetail() {
    const cardId = detailCardId
    closeDialogThenFocus(
      () => setDetailCardId(null),
      () => {
        if (cardId !== null) focusTargets.focusCardButton(cardId)
      },
    )
  }

  /**
   * 詳細ダイアログの削除の確認で「削除する」。消せたらダイアログを閉じる。
   * 消したカードにはフォーカスを戻せないので、「＋ 新規」ボタンにフォーカスを移す。
   * 失敗したら Error を投げ、ダイアログにメッセージを出す（カードは残る）。
   */
  async function removeCard(id: number) {
    await board.removeCard(id)
    closeDialogThenFocus(
      () => setDetailCardId(null),
      () => newButtonRef.current?.focus(),
    )
  }

  /** リスト削除の確認ダイアログを、何もせずに閉じる。押した「×」にフォーカスを戻す */
  function cancelDeleteList() {
    const listId = deleteListId
    closeDialogThenFocus(
      () => setDeleteListId(null),
      () => {
        if (listId !== null) focusTargets.focusDeleteListButton(listId)
      },
    )
  }

  /**
   * 確認ダイアログで「削除する」（UC-07）。消せたらダイアログを閉じる。
   * 消したリストにはフォーカスを戻せないので、「＋ リストを追加」ボタンにフォーカスを移す。
   * 失敗したら Error を投げ、ダイアログにメッセージを出す（リストは残る）。
   */
  async function removeList(listId: number) {
    await board.removeList(listId)
    closeDialogThenFocus(() => setDeleteListId(null), focusTargets.focusAddListButton)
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
            ? () => setNewCardOpen(true)
            : undefined
        }
      />
      {state.status === 'loading' && <p className={styles.message}>読み込み中…</p>}
      {state.status === 'error' && (
        <div className={styles.error} role="alert">
          <p className={styles.errorText}>{state.message}</p>
          <button type="button" className={styles.reloadButton} onClick={board.reload}>
            再読み込み
          </button>
        </div>
      )}
      {state.status === 'success' && board.notice && (
        <div className={styles.error} role="alert">
          <p className={styles.errorText}>{board.notice}</p>
          <button type="button" className={styles.reloadButton} onClick={board.dismissNotice}>
            閉じる
          </button>
        </div>
      )}
      {state.status === 'success' && (
        <Board
          board={state.board}
          focusTargetRefs={focusTargets.refs}
          onOpenCard={openCardDetail}
          // どれも失敗したときは中でメッセージを出すので、終わるのを待たない
          onMoveCard={(card, listId, position) => void board.moveCardByDrag(card, listId, position)}
          onMoveList={(listId, position) => void board.moveListByDrag(listId, position)}
          onSortCards={(listId, key) => void board.sortListCards(listId, key)}
          onRenameList={(listId, name) => void board.renameList(listId, name)}
          onAddList={board.addList}
          onDeleteList={(list) => setDeleteListId(list.id)}
          onAddCard={board.addCard}
        />
      )}
      {newCardOpen && state.status === 'success' && (
        <NewCardDialog
          lists={state.board.lists}
          onSubmit={addCardFromDialog}
          onCancel={closeNewCard}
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
      {detailCard && state.status === 'success' && (
        <CardDetailDialog
          card={detailCard}
          lists={state.board.lists}
          today={toDateString(new Date())}
          onSave={(input, listId) => board.saveCard(detailCard, input, listId)}
          onMove={(listId) => board.moveCardToList(detailCard, listId)}
          onDelete={() => removeCard(detailCard.id)}
          onClose={closeCardDetail}
        />
      )}
    </>
  )
}

export default App
