import {
  formatDueDate,
  formatDueLabel,
  getDueStatus,
  PRIORITY_LABELS,
  REPEAT_DESCRIPTIONS,
  REPEAT_LABELS,
} from '../board/cardBadges'
import type { Priority, Repeat } from '../types'
import styles from './CardBadges.module.css'

type Props = {
  priority: Priority | null
  due: string | null
  /** 繰り返し。「↻ 毎日」「↻ 1日おき」の印を出す（null・省略は出さない） */
  repeat?: Repeat | null
  /** 今日の日付（"2026-12-10" の形） */
  today: string
  /** true なら期限を年まで出す（「2026年12月10日」）。false なら「期限 12/10」 */
  fullDate?: boolean
}

/**
 * 優先順位・期限・繰り返しの印（docs/screens.md 2-2 No.12）。
 * 優先順位：高=赤・中=黄・低=緑。期限：今日までなら黄色、過ぎていたら赤。繰り返し：青で「↻ 毎日」「↻ 1日おき」。
 * どれも設定していなければ何も出さない。
 */
export function CardBadges({ priority, due, repeat = null, today, fullDate = false }: Props) {
  if (!priority && !due && !repeat) return null

  const dueStatus = due ? getDueStatus(due, today) : null

  return (
    <div className={styles.badges}>
      {priority && (
        <span
          className={`${styles.badge} ${styles[priority]}`}
          title={`優先順位：${PRIORITY_LABELS[priority]}`}
        >
          {PRIORITY_LABELS[priority]}
        </span>
      )}
      {due && dueStatus && (
        <span className={`${styles.badge} ${styles.due} ${styles[dueStatus]}`}>
          {fullDate ? formatDueDate(due, dueStatus) : formatDueLabel(due, dueStatus)}
        </span>
      )}
      {repeat && (
        <span
          className={`${styles.badge} ${styles.repeat}`}
          title={`${REPEAT_LABELS[repeat]}繰り返す（${REPEAT_DESCRIPTIONS[repeat]}）`}
        >
          ↻ {REPEAT_LABELS[repeat]}
        </span>
      )}
    </div>
  )
}
