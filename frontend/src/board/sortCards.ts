import type { Card, Priority } from '../types'

/** 並べ方。priority：優先順位順 / due：期限順（docs/functions.md の UC-09） */
export type SortKey = 'priority' | 'due'

/** メニューに出す並べ方の名前（docs/screens.md 2-2 No.11） */
export const SORT_LABELS: Record<SortKey, string> = {
  priority: '優先順位順（高 → 低）',
  due: '期限順（近い → 遠い）',
}

/** 優先順位の順番。小さいほど上（高 → 中 → 低 → なし） */
const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

function priorityRank(card: Card): number {
  return card.priority ? PRIORITY_RANK[card.priority] : 3
}

/** 期限が近い順。期限なしは一番下。"YYYY-MM-DD" の形どうしなら、文字の大小がそのまま日付の前後になる */
function compareDue(a: Card, b: Card): number {
  if (a.due === b.due) return 0
  if (a.due === null) return 1
  if (b.due === null) return -1
  return a.due < b.due ? -1 : 1
}

function comparePriority(a: Card, b: Card): number {
  return priorityRank(a) - priorityRank(b)
}

/**
 * リストのカードを、選んだ並べ方で並べ直した新しい配列を返す（元の配列は変えない）。
 * - 優先順位順：高 → 中 → 低 → なし。同じ優先順位なら期限が近い順
 * - 期限順：期限が近い順で、期限なしは一番下。同じ期限なら優先順位が高い順
 * どちらも、同じ順位のカードは元の順番のまま（Array.prototype.sort は順番を保つ並べ方）。
 *
 * @param cards 1 つのリストのカード（上から順）
 */
export function sortCards(cards: Card[], key: SortKey): Card[] {
  const compare =
    key === 'priority'
      ? (a: Card, b: Card) => comparePriority(a, b) || compareDue(a, b)
      : (a: Card, b: Card) => compareDue(a, b) || comparePriority(a, b)
  return [...cards].sort(compare)
}
