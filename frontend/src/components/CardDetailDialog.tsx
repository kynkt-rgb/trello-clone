import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import { flushSync } from 'react-dom'
import {
  cardToFormValues,
  formValuesToCardInput,
  TEXT_REQUIRED_MESSAGE,
  type CardFormValues,
} from '../board/cardForm'
import type { BoardList, Card, CardInput } from '../types'
import { CardBadges } from './CardBadges'
import styles from './CardDetailDialog.module.css'
import formStyles from './CardForm.module.css'
import { CardFormFields } from './CardFormFields'
import { ListSelectField } from './ListSelectField'

type Props = {
  card: Card
  /** ボードのリスト（左から順）。移動先のボタンと、編集のリストの選択肢に使う */
  lists: BoardList[]
  /** 今日の日付（"2026-12-10" の形） */
  today: string
  /**
   * 編集して「保存」を押したときに呼ぶ。listId は編集で選んだリスト（変えていなければ今のリスト）。
   * 保存に失敗したら Error を投げる（そのメッセージをダイアログに出す）。成功したら、呼び出し側で card を新しい内容にする。
   */
  onSave: (card: CardInput, listId: number) => Promise<void>
  /**
   * 移動先のボタン（「作業中へ」など）を押したときに呼ぶ。そのリストの一番下へ移す。
   * 失敗したら Error を投げる（そのメッセージをダイアログに出す）。成功したら、呼び出し側で card を新しい内容にする。
   */
  onMove: (listId: number) => Promise<void>
  /** 「×」/ Esc / ダイアログの外をクリックで閉じる */
  onClose: () => void
}

/**
 * カードの詳細ダイアログ（docs/screens.md DL-02）。
 * 開いたときは、タイトル・リスト・優先度・期限・詳細（全文）を見る表示。
 * 「編集」を押すと入力欄に変わり、書き換えて「保存」するとサーバー（データベース）に保存する（UC-08 カードを編集する）。
 * 見る表示の「作業中へ」などのボタンか、編集でリストを選ぶと、別のリストの一番下へ移す（UC-04 カードを移動する）。
 */
export function CardDetailDialog({ card, lists, today, onSave, onMove, onClose }: Props) {
  const titleId = useId()
  // 編集中の入力欄の中身。null なら見る表示
  const [values, setValues] = useState<CardFormValues | null>(null)
  // 編集で選んでいるリスト
  const [listId, setListId] = useState(card.listId)
  const [error, setError] = useState<string | null>(null)
  // 保存中・移動中は true。その間はボタンを押せない
  const [saving, setSaving] = useState(false)
  const editing = values !== null
  const listName = lists.find((list) => list.id === card.listId)?.name ?? ''
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  // 編集を終えて見る表示に戻ったら、「編集」ボタンにフォーカスを戻す（開いたときは「×」に入れる）
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  useEffect(() => {
    if (wasEditing.current && !editing) editButtonRef.current?.focus()
    wasEditing.current = editing
  }, [editing])

  function startEditing() {
    setValues(cardToFormValues(card))
    setListId(card.listId)
    setError(null)
  }

  async function handleMove(toListId: number) {
    if (saving) return
    setError(null)
    setSaving(true)
    try {
      await onMove(toListId)
      // 押したボタンは消える（今のリストになる）ので、フォーカスを「×」に移す。
      // 「×」は移動中は押せない（disabled）ので、先に押せる状態を画面に出してから移す
      flushSync(() => setSaving(false))
      closeButtonRef.current?.focus()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'カードを移動できませんでした。')
      setSaving(false)
    }
  }

  function cancelEditing() {
    setValues(null)
    setError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || values === null) return

    const input = formValuesToCardInput(values)
    if (input === null) {
      setError(TEXT_REQUIRED_MESSAGE)
      return
    }

    setError(null)
    setSaving(true)
    try {
      await onSave(input, listId)
      setValues(null)
    } catch (e: unknown) {
      // 入力した内容は残したまま、メッセージを出す
      setError(e instanceof Error ? e.message : 'カードを保存できませんでした。')
    } finally {
      setSaving(false)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    if (saving) return
    // 編集中の Esc は、編集をやめて見る表示に戻るだけ（ダイアログは閉じない）
    if (editing) cancelEditing()
    else onClose()
  }

  // 暗くなっている部分（ダイアログの外）を押したときだけ閉じる。
  // 編集中は、うっかり入力が消えないように閉じない
  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !editing) onClose()
  }

  return (
    <div className={styles.backdrop} onClick={handleBackdropClick}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.heading}>
            {editing ? 'カードを編集' : card.text}
          </h2>
          <button
            type="button"
            ref={closeButtonRef}
            className={styles.close}
            onClick={onClose}
            aria-label="閉じる"
            disabled={saving}
            autoFocus
          >
            ×
          </button>
        </div>

        {editing ? (
          <form className={formStyles.form} onSubmit={handleSubmit} noValidate>
            <ListSelectField lists={lists} value={listId} onChange={setListId} />

            <CardFormFields
              values={values}
              onChange={setValues}
              textInvalid={error === TEXT_REQUIRED_MESSAGE}
            />

            {error && (
              <p className={formStyles.error} role="alert">
                {error}
              </p>
            )}

            <div className={formStyles.actions}>
              <button
                type="button"
                className={formStyles.cancel}
                onClick={cancelEditing}
                disabled={saving}
              >
                キャンセル
              </button>
              <button type="submit" className={formStyles.submit} disabled={saving}>
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <dl className={styles.items}>
              <div className={styles.item}>
                <dt className={styles.label}>リスト</dt>
                <dd className={styles.value}>{listName}</dd>
              </div>
              {lists.length > 1 && (
                <div className={styles.item}>
                  <dt className={styles.label}>移動</dt>
                  <dd className={`${styles.value} ${styles.moveButtons}`}>
                    {lists
                      .filter((list) => list.id !== card.listId)
                      .map((list) => (
                        <button
                          key={list.id}
                          type="button"
                          className={styles.moveButton}
                          onClick={() => handleMove(list.id)}
                          disabled={saving}
                        >
                          {list.name}へ
                        </button>
                      ))}
                  </dd>
                </div>
              )}
              <div className={styles.item}>
                <dt className={styles.label}>優先度</dt>
                <dd className={styles.value}>
                  {card.priority ? (
                    <CardBadges priority={card.priority} due={null} today={today} />
                  ) : (
                    <span className={styles.none}>なし</span>
                  )}
                </dd>
              </div>
              <div className={styles.item}>
                <dt className={styles.label}>期限</dt>
                <dd className={styles.value}>
                  {card.due ? (
                    <CardBadges priority={null} due={card.due} today={today} fullDate />
                  ) : (
                    <span className={styles.none}>なし</span>
                  )}
                </dd>
              </div>
              <div className={styles.item}>
                <dt className={styles.label}>詳細</dt>
                <dd className={styles.value}>
                  {card.description ? (
                    <p className={styles.description}>{card.description}</p>
                  ) : (
                    <span className={styles.none}>なし</span>
                  )}
                </dd>
              </div>
            </dl>
            {error && (
              <p className={`${formStyles.error} ${styles.viewError}`} role="alert">
                {error}
              </p>
            )}
            <div className={formStyles.actions}>
              <button
                type="button"
                ref={editButtonRef}
                className={formStyles.submit}
                onClick={startEditing}
                disabled={saving}
              >
                編集
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
