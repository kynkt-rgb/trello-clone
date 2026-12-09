import { useId } from 'react'
import { REPEAT_DESCRIPTIONS, REPEAT_LABELS } from '../board/cardBadges'
import type { Repeat } from '../types'
import styles from './RepeatButtons.module.css'

/** 選べる値。'' は「しない」（繰り返さない） */
type Value = Repeat | ''

const OPTIONS: { value: Value; label: string; title: string }[] = [
  { value: '', label: 'しない', title: '繰り返さない' },
  ...(Object.keys(REPEAT_LABELS) as Repeat[]).map((r) => ({
    value: r,
    label: REPEAT_LABELS[r],
    title: REPEAT_DESCRIPTIONS[r],
  })),
]

type Props = {
  value: Value
  onChange: (value: Value) => void
}

/**
 * 繰り返しを「しない」「↻ 毎日」「↻ 1日おき」のボタンから 1 つ選ぶ（docs/screens.md 2-2 No.19、UC-10）。
 * 新規登録フォーム・詳細ダイアログの編集・リストの「＋ カードを追加」で使う。
 * 「毎日」のカードは「完了」に入れると次の日に、「1日おき」のカードは 2 日後に「やること」の一番上へ戻る。
 *
 * 優先度のボタン（PriorityButtons）と同じく、中身は「繰り返し」という名前のグループに入ったラジオボタンで、
 * 見た目だけをボタンにしている。Tab でグループに入って ← → で選べ、画面読み上げにはどれが選ばれているかが伝わる。
 */
export function RepeatButtons({ value, onChange }: Props) {
  // 同じ画面に複数あっても（リストごとの「＋ カードを追加」など）ぶつからない、グループの名前
  const name = useId()

  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>繰り返し</legend>
      <div className={styles.options}>
        {OPTIONS.map((option) => (
          <label
            key={option.value || 'none'}
            className={`${styles.option} ${option.value ? styles.repeat : styles.none}`}
            title={option.title}
          >
            <input
              type="radio"
              className={styles.radio}
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.value && <span aria-hidden="true">↻ </span>}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
