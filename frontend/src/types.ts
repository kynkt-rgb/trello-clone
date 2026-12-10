// API が送り受けするデータの型。
// 形は docs/data.md の「4. API」と、バックエンドの BoardResponse.java・CardResponse.java に合わせている。

/** 優先順位。設定していなければ null */
export type Priority = 'high' | 'medium' | 'low'

/** カードの繰り返し（UC-10）。daily：毎日 / every_other_day：1日おき */
export type Repeat = 'daily' | 'every_other_day'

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
  /** タイトル */
  text: string
  /** 詳細。設定していなければ null */
  description: string | null
  /** 入っているリストの id */
  listId: number
  /** リストの中で上から何番目か（0 から数える） */
  position: number
  priority: Priority | null
  /** 期限。"2026-12-10" の形の文字。設定していなければ null */
  due: string | null
  /** 繰り返し。毎日なら「完了」に入れた次の日に、1日おきなら 2 日後に「やること」へ戻る（UC-10）。繰り返さなければ null */
  repeat: Repeat | null
}

/** ボード全体（すべてのリストとカード） */
export type Board = {
  lists: BoardList[]
  cards: Card[]
}

/**
 * カードを作る・書き換えるときに送るデータ（POST /api/lists/{listId}/cards・PATCH /api/cards/{id}）。
 * text 以外は null で「設定なし」
 */
export type CardInput = {
  text: string
  description: string | null
  priority: Priority | null
  /** "2026-12-10" の形の文字 */
  due: string | null
  /** 繰り返し。繰り返さなければ null */
  repeat: Repeat | null
}
