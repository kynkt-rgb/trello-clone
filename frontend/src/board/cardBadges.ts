import type { Priority, Repeat } from '../types'

/** 優先順位の表示名（docs/screens.md 2-2 No.12） */
export const PRIORITY_LABELS: Record<Priority, string> = {
  high: '高',
  medium: '中',
  low: '低',
}

/** 繰り返しの表示名（docs/screens.md 2-2 No.12・No.19） */
export const REPEAT_LABELS: Record<Repeat, string> = {
  daily: '毎日',
  every_other_day: '1日おき',
}

/** 繰り返しのカードが、いつ「やること」へ戻るか（docs/screens.md 2-2 No.13、UC-10） */
export const REPEAT_DESCRIPTIONS: Record<Repeat, string> = {
  daily: '「完了」に入れると、次の日に「やること」へ戻る',
  every_other_day: '「完了」に入れると、2日後に「やること」へ戻る',
}

/** 期限の状態。normal：まだ先 / today：今日まで / overdue：過ぎている */
export type DueStatus = 'normal' | 'today' | 'overdue'

/**
 * 日付を "2026-12-10" の形の文字にする（パソコンの時刻で数える）。
 * new Date("2026-12-10") は UTC の 0 時として扱われ、日本時間だと日付がずれることがあるので、
 * 期限は文字のまま比べ、今日の日付のほうをこの形にそろえる。
 */
export function toDateString(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * 期限の状態を調べる。
 * "YYYY-MM-DD" の形どうしなら、文字の大小がそのまま日付の前後になる。
 */
export function getDueStatus(due: string, today: string): DueStatus {
  if (due < today) return 'overdue'
  if (due === today) return 'today'
  return 'normal'
}

/** 期限の印の文字。例：「期限 12/10」「期限 12/5（今日）」「期限 12/3（過ぎています）」 */
export function formatDueLabel(due: string, status: DueStatus): string {
  const [, m, d] = due.split('-')
  const base = `期限 ${Number(m)}/${Number(d)}`
  if (status === 'overdue') return `${base}（過ぎています）`
  if (status === 'today') return `${base}（今日）`
  return base
}

/**
 * 期限を年まで入れた文字にする（カードの詳細ダイアログで使う）。
 * 例：「2026年12月10日」「2026年12月5日（今日）」「2026年12月3日（過ぎています）」
 */
export function formatDueDate(due: string, status: DueStatus): string {
  const [y, m, d] = due.split('-')
  const base = `${Number(y)}年${Number(m)}月${Number(d)}日`
  if (status === 'overdue') return `${base}（過ぎています）`
  if (status === 'today') return `${base}（今日）`
  return base
}
