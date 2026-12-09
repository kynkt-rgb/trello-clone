import { useId } from 'react'
import { PRIORITY_LABELS } from '../board/cardBadges'
import type { Priority } from '../types'
import styles from './PriorityButtons.module.css'

/** 選べる値。'' は「なし」（設定しない） */
type Value = Priority | ''

const OPTIONS: { value: Value; label: string }[] = [
  { value: '', label: 'なし' },
  ...(Object.keys(PRIORITY_LABELS) as Priority[]).map((p) => ({
    value: p,
    label: PRIORITY_LABELS[p],
  })),
]

type Props = {
  value: Value
  onChange: (value: Value) => void
}

/**
 * 優先度を「なし」「高」「中」「低」のボタンから 1 つ選ぶ（docs/screens.md 2-2 No.18）。
 * 新規登録フォーム・詳細ダイアログの編集・リストの「＋ カードを追加」で使う。
 *
 * 中身は「優先度」という名前のグループ（fieldset）に入ったラジオボタンで、見た目だけをボタンにしている。
 * そのため、Tab でグループに入って ← → で選べ、画面読み上げにはどれが選ばれているかが伝わる。
 */
export function PriorityButtons({ value, onChange }: Props) {
  // 同じ画面に複数あっても（リストごとの「＋ カードを追加」など）ぶつからない、グループの名前
  const name = useId()

  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>優先度</legend>
      <div className={styles.options}>
        {OPTIONS.map((option) => (
          <label
            key={option.value || 'none'}
            className={`${styles.option} ${styles[option.value || 'none']}`}
          >
            <input
              type="radio"
              className={styles.radio}
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
