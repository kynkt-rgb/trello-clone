import { describe, expect, it } from 'vitest'
import {
  formatDueDate,
  formatDueLabel,
  getDueStatus,
  PRIORITY_LABELS,
  toDateString,
} from './cardBadges'

describe('PRIORITY_LABELS', () => {
  it('優先順位を「高・中・低」で表す', () => {
    expect(PRIORITY_LABELS).toEqual({ high: '高', medium: '中', low: '低' })
  })
})

describe('toDateString', () => {
  it('パソコンの時刻の日付を "YYYY-MM-DD" の形にする（月と日は 2 桁）', () => {
    expect(toDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(toDateString(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31')
  })
})

describe('getDueStatus', () => {
  const today = '2026-12-05'

  it('今日より前なら overdue', () => {
    expect(getDueStatus('2026-12-04', today)).toBe('overdue')
    expect(getDueStatus('2025-12-31', today)).toBe('overdue')
  })

  it('今日なら today', () => {
    expect(getDueStatus('2026-12-05', today)).toBe('today')
  })

  it('今日より後なら normal', () => {
    expect(getDueStatus('2026-12-06', today)).toBe('normal')
    expect(getDueStatus('2027-01-01', today)).toBe('normal')
  })
})

describe('formatDueLabel', () => {
  it('月と日を先頭の 0 なしで出す', () => {
    expect(formatDueLabel('2026-01-09', 'normal')).toBe('期限 1/9')
    expect(formatDueLabel('2026-12-10', 'normal')).toBe('期限 12/10')
  })

  it('今日なら「（今日）」、過ぎていたら「（過ぎています）」を付ける', () => {
    expect(formatDueLabel('2026-12-05', 'today')).toBe('期限 12/5（今日）')
    expect(formatDueLabel('2026-12-03', 'overdue')).toBe('期限 12/3（過ぎています）')
  })
})

describe('formatDueDate', () => {
  it('年・月・日で出す（月と日の 0 は付けない）', () => {
    expect(formatDueDate('2026-01-05', 'normal')).toBe('2026年1月5日')
  })

  it('今日なら「（今日）」、過ぎていたら「（過ぎています）」を付ける', () => {
    expect(formatDueDate('2026-12-05', 'today')).toBe('2026年12月5日（今日）')
    expect(formatDueDate('2026-12-03', 'overdue')).toBe('2026年12月3日（過ぎています）')
  })
})
