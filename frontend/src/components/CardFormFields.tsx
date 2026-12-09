import { useId, useRef } from 'react'
import {
  DESCRIPTION_TOO_LONG_MESSAGE,
  TEXT_REQUIRED_MESSAGE,
  TEXT_TOO_LONG_MESSAGE,
  type CardFormValues,
} from '../board/cardForm'
import styles from './CardForm.module.css'
import { PriorityButtons } from './PriorityButtons'
import { RepeatButtons } from './RepeatButtons'

type Props = {
  values: CardFormValues
  onChange: (values: CardFormValues) => void
  /** フォームに出しているエラーのメッセージ。タイトル・詳細のエラーなら、その入力欄を赤くする */
  error: string | null
}

/**
 * カードのタイトル・詳細・優先度・期限・繰り返すかの入力欄（docs/screens.md DL-02・DL-03）。
 * 新規登録フォームと、詳細ダイアログの編集で同じものを使う。開いたらタイトル欄にカーソルを入れる。
 */
export function CardFormFields({ values, onChange, error }: Props) {
  const textInvalid = error === TEXT_REQUIRED_MESSAGE || error === TEXT_TOO_LONG_MESSAGE
  const descriptionInvalid = error === DESCRIPTION_TOO_LONG_MESSAGE
  const dueId = useId()
  const dueRef = useRef<HTMLInputElement>(null)

  function set<K extends keyof CardFormValues>(key: K, value: CardFormValues[K]) {
    onChange({ ...values, [key]: value })
  }

  return (
    <>
      <label className={styles.field}>
        <span className={styles.label}>
          タイトル<span className={styles.required}>（必須）</span>
        </span>
        <input
          className={styles.input}
          type="text"
          value={values.text}
          onChange={(e) => set('text', e.target.value)}
          aria-invalid={textInvalid}
          autoFocus
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>詳細</span>
        <textarea
          className={`${styles.input} ${styles.textarea}`}
          value={values.description}
          rows={4}
          onChange={(e) => set('description', e.target.value)}
          aria-invalid={descriptionInvalid}
        />
      </label>

      <div className={styles.row}>
        <div className={styles.field}>
          <PriorityButtons value={values.priority} onChange={(p) => set('priority', p)} />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={dueId}>
            期限
          </label>
          <div className={styles.dueRow}>
            <input
              ref={dueRef}
              id={dueId}
              className={styles.input}
              type="date"
              value={values.due}
              onChange={(e) => set('due', e.target.value)}
            />
            {/* 日付の欄には消すボタンがないブラウザもあるので、ボタンで「なし」に戻せるようにする（No.20）。
                押すとボタンが消えるので、フォーカスは期限の欄へ移す */}
            {values.due !== '' && (
              <button
                type="button"
                className={styles.clearDue}
                onClick={() => {
                  set('due', '')
                  dueRef.current?.focus()
                }}
              >
                期限なし
              </button>
            )}
          </div>
        </div>
      </div>

      <RepeatButtons value={values.repeat} onChange={(repeat) => set('repeat', repeat)} />
    </>
  )
}
