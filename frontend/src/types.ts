// GET /api/board が返すデータの型。
// 形は docs/data.md の「4. API」と、バックエンドの BoardResponse.java に合わせている。

/** 優先順位。設定していなければ null */
export type Priority = 'high' | 'medium' | 'low'

/** リスト（列）1つ分 */
export type BoardList = {
  id: number
  name: string
  /** 左から何番目か（0 から数える） */
  position: number
}

/** カード1枚分 */
export type Card = {
  id: number
  text: string
  /** 入っているリストの id */
  listId: number
  /** リストの中で上から何番目か（0 から数える） */
  position: number
  priority: Priority | null
  /** 期限。"2026-12-10" の形の文字。設定していなければ null */
  due: string | null
}

/** ボード全体（すべてのリストとカード） */
export type Board = {
  lists: BoardList[]
  cards: Card[]
}
