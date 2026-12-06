import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { PRIORITY_LABELS } from '../board/cardBadges'
import type { BoardList, NewCard, Priority } from '../types'
import styles from './NewCardDialog.module.css'

/** 入力できる文字数の上限（docs/data.md「6. 入力のチェック」とサーバーのチェックに合わせる） */
export const TEXT_MAX_LENGTH = 500
export const DESCRIPTION_MAX_LENGTH = 2000

type Props = {
  /** 登録先に選べるリスト（左から順）。最初のリストを選んだ状態で開く */
  lists: BoardList[]
  /**
   * 「登録」を押したときに呼ぶ。保存に失敗したら Error を投げる（そのメッセージをフォームに出す）。
   * 成功したら、呼び出し側でフォームを閉じる。
   */
  onSubmit: (listId: number, card: NewCard) => Promise<void>
  /** 「キャンセル」/ Esc で閉じる */
  onCancel: () => void
}

/**
 * カードの新規登録フォーム（docs/screens.md DL-03）。
 * リスト・タイトル・詳細・優先度・期限を入力して「登録」を押すと、サーバー（データベース）に保存する。
 */
export function NewCardDialog({ lists, onSubmit, onCancel }: Props) {
  const [listId, setListId] = useState(lists[0]?.id ?? 0)
  const [text, setText] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Priority | ''>('')
  const [due, setDue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const titleId = useId()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const trimmedText = text.trim()
    if (trimmedText === '') {
      setError('タイトルを入力してください')
      return
    }

    setError(null)
    setSubmitting(true)
    try {
      await onSubmit(listId, {
        text: trimmedText,
        description: description.trim() === '' ? null : description.trim(),
        priority: priority === '' ? null : priority,
        due: due === '' ? null : due,
      })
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
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <label className={styles.field}>
            <span className={styles.label}>リスト</span>
            <select
              className={styles.input}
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

          <label className={styles.field}>
            <span className={styles.label}>
              タイトル<span className={styles.required}>（必須）</span>
            </span>
            <input
              className={styles.input}
              type="text"
              value={text}
              maxLength={TEXT_MAX_LENGTH}
              onChange={(e) => setText(e.target.value)}
              aria-invalid={error === 'タイトルを入力してください'}
              autoFocus
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>詳細</span>
            <textarea
              className={`${styles.input} ${styles.textarea}`}
              value={description}
              maxLength={DESCRIPTION_MAX_LENGTH}
              rows={4}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div className={styles.row}>
            <label className={styles.field}>
              <span className={styles.label}>優先度</span>
              <select
                className={styles.input}
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority | '')}
              >
                <option value="">なし</option>
                {(Object.keys(PRIORITY_LABELS) as Priority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span className={styles.label}>期限</span>
              <input
                className={styles.input}
                type="date"
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </label>
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.cancel}
              onClick={onCancel}
              disabled={submitting}
            >
              キャンセル
            </button>
            <button type="submit" className={styles.submit} disabled={submitting}>
              {submitting ? '登録中…' : '登録'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
