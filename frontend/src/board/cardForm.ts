import type { Card, CardInput, Priority, Repeat } from '../types'
import { countChars } from './textLength'

/** 入力できる文字数の上限（docs/data.md「6. 入力のチェック」とサーバーのチェックに合わせる） */
export const TEXT_MAX_LENGTH = 500
export const DESCRIPTION_MAX_LENGTH = 2000

/** 送れないときに出すメッセージ（サーバーのメッセージとそろえる） */
export const TEXT_REQUIRED_MESSAGE = 'タイトルを入力してください'
export const TEXT_TOO_LONG_MESSAGE = `タイトルは${TEXT_MAX_LENGTH}文字以内で入力してください`
export const DESCRIPTION_TOO_LONG_MESSAGE = `詳細は${DESCRIPTION_MAX_LENGTH}文字以内で入力してください`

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
  /** 繰り返し。繰り返さないは '' */
  repeat: Repeat | ''
}

/** 何も入っていない入力欄（新規登録フォームを開いたとき） */
export const EMPTY_CARD_FORM: CardFormValues = {
  text: '',
  description: '',
  priority: '',
  due: '',
  repeat: '',
}

/** 今のカードの内容を入れた入力欄（編集を始めたとき）。null は '' にする */
export function cardToFormValues(card: Card): CardFormValues {
  return {
    text: card.text,
    description: card.description ?? '',
    priority: card.priority ?? '',
    due: card.due ?? '',
    repeat: card.repeat ?? '',
  }
}

/**
 * 入力欄の中身をチェックし、送れないときはそのメッセージを返す。送れるときは null。
 * 長さは、前後の空白を取り除いたあとの文字の数で数える（絵文字なども 1 文字）。
 */
export function cardFormError(values: CardFormValues): string | null {
  if (values.text.trim() === '') return TEXT_REQUIRED_MESSAGE
  if (countChars(values.text) > TEXT_MAX_LENGTH) return TEXT_TOO_LONG_MESSAGE
  if (countChars(values.description) > DESCRIPTION_MAX_LENGTH) return DESCRIPTION_TOO_LONG_MESSAGE
  return null
}

/**
 * 入力欄の中身を、サーバーに送る形にする（先に cardFormError でチェックしておく）。
 * タイトルと詳細は前後の空白を取り除き、空（空白だけ）の詳細・優先順位・期限・繰り返しは null（設定なし）にする。
 */
export function formValuesToCardInput(values: CardFormValues): CardInput {
  const text = values.text.trim()
  const description = values.description.trim()
  return {
    text,
    description: description === '' ? null : description,
    priority: values.priority === '' ? null : values.priority,
    due: values.due === '' ? null : values.due,
    repeat: values.repeat === '' ? null : values.repeat,
  }
}
