import type { Card, CardInput, Priority } from '../types'

/** 入力できる文字数の上限（docs/data.md「6. 入力のチェック」とサーバーのチェックに合わせる） */
export const TEXT_MAX_LENGTH = 500
export const DESCRIPTION_MAX_LENGTH = 2000

/** タイトルが空のときに出すメッセージ */
export const TEXT_REQUIRED_MESSAGE = 'タイトルを入力してください'

/**
 * カードの入力欄の中身（新規登録フォームと、詳細ダイアログの編集で使う）。
 * 入力欄は文字しか扱えないので、「設定なし」は空の文字 '' で表す。
 */
export type CardFormValues = {
  text: string
  description: string
  priority: Priority | ''
  /** "2026-12-10" の形。設定なしは '' */
  due: string
}

/** 何も入っていない入力欄（新規登録フォームを開いたとき） */
export const EMPTY_CARD_FORM: CardFormValues = { text: '', description: '', priority: '', due: '' }

/** 今のカードの内容を入れた入力欄（編集を始めたとき）。null は '' にする */
export function cardToFormValues(card: Card): CardFormValues {
  return {
    text: card.text,
    description: card.description ?? '',
    priority: card.priority ?? '',
    due: card.due ?? '',
  }
}

/**
 * 入力欄の中身を、サーバーに送る形にする。
 * タイトルと詳細は前後の空白を取り除き、空（空白だけ）の詳細・優先順位・期限は null（設定なし）にする。
 * タイトルが空（空白だけ）なら送れないので null を返す。
 */
export function formValuesToCardInput(values: CardFormValues): CardInput | null {
  const text = values.text.trim()
  if (text === '') return null
  const description = values.description.trim()
  return {
    text,
    description: description === '' ? null : description,
    priority: values.priority === '' ? null : values.priority,
    due: values.due === '' ? null : values.due,
  }
}
