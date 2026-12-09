import styles from './RepeatToggle.module.css'

type Props = {
  value: boolean
  onChange: (value: boolean) => void
}

/**
 * 「↻ 毎日繰り返す」の切り替えボタン（docs/screens.md 2-2 No.19、UC-10）。
 * 押すたびにオン・オフが切り替わり、オンのときは青くする。
 * オンのカードは、「完了」に入れると、次の日に「やること」の一番上へ戻る。
 * 画面読み上げには、押されている（オン）かどうかを aria-pressed で伝える。
 */
export function RepeatToggle({ value, onChange }: Props) {
  return (
    <button
      type="button"
      className={styles.toggle}
      aria-pressed={value}
      title="オンにすると、「完了」に入れた次の日に「やること」へ戻ります"
      onClick={() => onChange(!value)}
    >
      <span aria-hidden="true">↻ </span>毎日繰り返す
    </button>
  )
}
