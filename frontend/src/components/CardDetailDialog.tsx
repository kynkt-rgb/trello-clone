import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import {
  cardFormError,
  cardToFormValues,
  formValuesToCardInput,
  type CardFormValues,
} from '../board/cardForm'
import type { BoardList, Card, CardInput } from '../types'
import styles from './CardDetailDialog.module.css'
import formStyles from './CardForm.module.css'
import { CardFormFields } from './CardFormFields'
import { ListSelectField } from './ListSelectField'
import { Modal } from './Modal'

type Props = {
  card: Card
  /** ボードのリスト（左から順）。移動先のボタンと、「リスト」の欄の選択肢に使う */
  lists: BoardList[]
  /**
   * 書き換えて「保存」を押したときに呼ぶ。listId は「リスト」の欄で選んだリスト（変えていなければ今のリスト）。
   * 保存に失敗したら Error を投げる（そのメッセージをダイアログに出す）。成功したら、呼び出し側で card を新しい内容にし、
   * そのあとダイアログは onClose を呼んで閉じる。
   */
  onSave: (card: CardInput, listId: number) => Promise<void>
  /**
   * 移動先のボタン（「作業中へ」など）を押したときに呼ぶ。そのリストの一番下へ移す。
   * 失敗したら Error を投げる（そのメッセージをダイアログに出す）。成功したら、呼び出し側で card を新しい内容にする。
   */
  onMove: (listId: number) => Promise<void>
  /**
   * 削除の確認で「削除する」を押したときに呼ぶ。成功したら、呼び出し側でボードからカードを消してダイアログを閉じる。
   * 失敗したら Error を投げる（そのメッセージをダイアログに出す）。
   */
  onDelete: () => Promise<void>
  /** 「×」/「キャンセル」/ Esc / ダイアログの外をクリック（書き換えていないとき）/ 保存できたとき に閉じる */
  onClose: () => void
}

/**
 * カードの詳細ダイアログ（docs/screens.md DL-02）。カードを押すと開く。
 * 開いたときから入力欄（リスト・タイトル・詳細・優先度・期限・繰り返し）が並び、書き換えて「保存」すると
 * サーバー（データベース）に保存してダイアログを閉じる（UC-08 カードを編集する）。
 * 「作業中へ」などのボタンを押すか、「リスト」の欄で選んで保存すると、別のリストの一番下へ移す（UC-04 カードを移動する）。
 * 左下の「削除」を押すと確認の表示に変わり、「削除する」でカードを消す（UC-03 カードを削除する）。
 * 元に戻せないので、いきなり消さずに必ず確認する。
 */
export function CardDetailDialog({ card, lists, onSave, onMove, onDelete, onClose }: Props) {
  const titleId = useId()
  const moveLabelId = useId()
  // 入力欄の中身。はじめは今のカードの内容
  const [values, setValues] = useState<CardFormValues>(() => cardToFormValues(card))
  // 開いたときの入力欄の中身。何か書き換えたかどうかを調べるのに使う
  const [initialValues] = useState(values)
  // 「リスト」の欄で選んでいるリスト
  const [listId, setListId] = useState(card.listId)
  // 削除の確認を出しているときは true
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 保存中・移動中・削除中は true。その間はボタンを押せない
  const [saving, setSaving] = useState(false)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const changed =
    listId !== card.listId ||
    (Object.keys(values) as (keyof CardFormValues)[]).some(
      (key) => values[key] !== initialValues[key],
    )

  // 削除の確認をやめて入力欄の表示に戻ったら、「削除」ボタンにフォーカスを戻す
  // （確認の表示を出したときは、うっかり消さないよう「キャンセル」に入れる）
  const deleteButtonRef = useRef<HTMLButtonElement>(null)
  const wasConfirmingDelete = useRef(false)
  useEffect(() => {
    if (wasConfirmingDelete.current && !confirmingDelete) deleteButtonRef.current?.focus()
    wasConfirmingDelete.current = confirmingDelete
  }, [confirmingDelete])

  async function handleMove(toListId: number) {
    if (saving) return
    setError(null)
    setSaving(true)
    try {
      await onMove(toListId)
      // 移したので、「リスト」の欄も新しいリストにする（書きかけのほかの入力はそのまま残す）
      setListId(toListId)
      // 押したボタンは消える（今のリストになる）ので、フォーカスを「×」に移す。
      // 「×」は移動中は押せない（disabled）ので、先に押せる状態を画面に出してから移す
      flushSync(() => setSaving(false))
      closeButtonRef.current?.focus()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'カードを移動できませんでした。')
      setSaving(false)
    }
  }

  function startConfirmingDelete() {
    setConfirmingDelete(true)
    setError(null)
  }

  function cancelDelete() {
    setConfirmingDelete(false)
    setError(null)
  }

  async function handleDelete() {
    if (saving) return
    setError(null)
    setSaving(true)
    try {
      // 消せたら、呼び出し側がダイアログを閉じる（このあと画面から消えるので、ここでは何もしない）
      await onDelete()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'カードを削除できませんでした。')
      setSaving(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return

    const invalid = cardFormError(values)
    if (invalid !== null) {
      setError(invalid)
      return
    }
    const input = formValuesToCardInput(values)

    setError(null)
    setSaving(true)
    try {
      await onSave(input, listId)
    } catch (e: unknown) {
      // 入力した内容は残したまま、メッセージを出す
      setError(e instanceof Error ? e.message : 'カードを保存できませんでした。')
      setSaving(false)
      return
    }
    // 保存できたら閉じる（呼び出し側が、そのカードにフォーカスを戻す）
    onClose()
  }

  function handleEscape() {
    if (saving) return
    // 削除の確認中の Esc は、やめて入力欄の表示に戻るだけ（ダイアログは閉じない）
    if (confirmingDelete) cancelDelete()
    else onClose()
  }

  // 暗くなっている部分（ダイアログの外）を押したときは、何も書き換えていなければ閉じる。
  // 書き換えていたら、うっかり入力が消えないように閉じない。削除の確認中も、答えを選ぶまで閉じない
  function handleBackdropClick() {
    if (!changed && !confirmingDelete && !saving) onClose()
  }

  return (
    <Modal
      labelledBy={titleId}
      className={styles.dialog}
      onEscape={handleEscape}
      onBackdropClick={handleBackdropClick}
    >
      <div className={styles.header}>
        <h2 id={titleId} className={styles.heading}>
          {confirmingDelete ? 'カードを削除しますか？' : card.text}
        </h2>
        <button
          type="button"
          ref={closeButtonRef}
          className={styles.close}
          onClick={onClose}
          aria-label="閉じる"
          disabled={saving}
        >
          ×
        </button>
      </div>

      {confirmingDelete ? (
        <>
          <p className={styles.confirmText}>
            「{card.text}」を削除します。削除すると元に戻せません。
          </p>
          {error && (
            <p className={`${formStyles.error} ${styles.viewError}`} role="alert">
              {error}
            </p>
          )}
          <div className={formStyles.actions}>
            <button
              type="button"
              className={formStyles.cancel}
              onClick={cancelDelete}
              disabled={saving}
              autoFocus
            >
              キャンセル
            </button>
            <button
              type="button"
              className={formStyles.danger}
              onClick={() => void handleDelete()}
              disabled={saving}
            >
              {saving ? '削除中…' : '削除する'}
            </button>
          </div>
        </>
      ) : (
        <form className={formStyles.form} onSubmit={(event) => void handleSubmit(event)} noValidate>
          {lists.length > 1 && (
            <div className={styles.item}>
              <span id={moveLabelId} className={styles.label}>
                移動
              </span>
              <div className={styles.moveButtons} role="group" aria-labelledby={moveLabelId}>
                {lists
                  .filter((list) => list.id !== card.listId)
                  .map((list) => (
                    <button
                      key={list.id}
                      type="button"
                      className={styles.moveButton}
                      onClick={() => void handleMove(list.id)}
                      disabled={saving}
                    >
                      {list.name}へ
                    </button>
                  ))}
              </div>
            </div>
          )}

          <ListSelectField lists={lists} value={listId} onChange={setListId} />

          <CardFormFields values={values} onChange={setValues} error={error} />

          {error && (
            <p className={formStyles.error} role="alert">
              {error}
            </p>
          )}

          <div className={formStyles.actions}>
            <button
              type="button"
              ref={deleteButtonRef}
              className={styles.deleteButton}
              onClick={startConfirmingDelete}
              disabled={saving}
            >
              削除
            </button>
            <button type="button" className={formStyles.cancel} onClick={onClose} disabled={saving}>
              キャンセル
            </button>
            <button type="submit" className={formStyles.submit} disabled={saving}>
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
