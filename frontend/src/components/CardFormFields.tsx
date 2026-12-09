import {
  DESCRIPTION_TOO_LONG_MESSAGE,
  TEXT_REQUIRED_MESSAGE,
  TEXT_TOO_LONG_MESSAGE,
  type CardFormValues,
} from '../board/cardForm'
import { PRIORITY_LABELS } from '../board/cardBadges'
import type { Priority } from '../types'
import styles from './CardForm.module.css'

type Props = {
  values: CardFormValues
  onChange: (values: CardFormValues) => void
  /** フォームに出しているエラーのメッセージ。タイトル・詳細のエラーなら、その入力欄を赤くする */
  error: string | null
}

/**
 * カードのタイトル・詳細・優先度・期限の入力欄（docs/screens.md DL-02・DL-03）。
 * 新規登録フォームと、詳細ダイアログの編集で同じものを使う。開いたらタイトル欄にカーソルを入れる。
 */
export function CardFormFields({ values, onChange, error }: Props) {
  const textInvalid = error === TEXT_REQUIRED_MESSAGE || error === TEXT_TOO_LONG_MESSAGE
  const descriptionInvalid = error === DESCRIPTION_TOO_LONG_MESSAGE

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
        <label className={styles.field}>
          <span className={styles.label}>優先度</span>
          <select
            className={styles.input}
            value={values.priority}
            onChange={(e) => set('priority', e.target.value as Priority | '')}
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
            value={values.due}
            onChange={(e) => set('due', e.target.value)}
          />
        </label>
      </div>
    </>
  )
}
