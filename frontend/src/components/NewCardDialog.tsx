import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  EMPTY_CARD_FORM,
  formValuesToCardInput,
  TEXT_REQUIRED_MESSAGE,
  type CardFormValues,
} from '../board/cardForm'
import type { BoardList, CardInput } from '../types'
import formStyles from './CardForm.module.css'
import { CardFormFields } from './CardFormFields'
import styles from './NewCardDialog.module.css'

type Props = {
  /** 登録先に選べるリスト（左から順）。最初のリストを選んだ状態で開く */
  lists: BoardList[]
  /**
   * 「登録」を押したときに呼ぶ。保存に失敗したら Error を投げる（そのメッセージをフォームに出す）。
   * 成功したら、呼び出し側でフォームを閉じる。
   */
  onSubmit: (listId: number, card: CardInput) => Promise<void>
  /** 「キャンセル」/ Esc で閉じる */
  onCancel: () => void
}

/**
 * カードの新規登録フォーム（docs/screens.md DL-03）。
 * リスト・タイトル・詳細・優先度・期限を入力して「登録」を押すと、サーバー（データベース）に保存する。
 */
export function NewCardDialog({ lists, onSubmit, onCancel }: Props) {
  const [listId, setListId] = useState(lists[0]?.id ?? 0)
  const [values, setValues] = useState<CardFormValues>(EMPTY_CARD_FORM)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const titleId = useId()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const card = formValuesToCardInput(values)
    if (card === null) {
      setError(TEXT_REQUIRED_MESSAGE)
      return
    }

    setError(null)
    setSubmitting(true)
    try {
      await onSubmit(listId, card)
      // 成功したときは呼び出し側がこのフォームを閉じるので、ここでは何もしない
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'カードを登録できませんでした。')
      setSubmitting(false)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && !submitting) {
      event.stopPropagation()
      onCancel()
    }
  }

  return (
    <div className={styles.backdrop}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
      >
        <h2 id={titleId} className={styles.heading}>
          カードを登録
        </h2>
        <form className={formStyles.form} onSubmit={handleSubmit} noValidate>
          <label className={formStyles.field}>
            <span className={formStyles.label}>リスト</span>
            <select
              className={formStyles.input}
              value={listId}
              onChange={(e) => setListId(Number(e.target.value))}
            >
              {lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name}
                </option>
              ))}
            </select>
          </label>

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
              onClick={onCancel}
              disabled={submitting}
            >
              キャンセル
            </button>
            <button type="submit" className={formStyles.submit} disabled={submitting}>
              {submitting ? '登録中…' : '登録'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
