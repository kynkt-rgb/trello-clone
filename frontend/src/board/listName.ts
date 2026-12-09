import { countChars } from './textLength'

/** リストの名前の長さの上限（docs/data.md「6. 入力のチェック」） */
export const NAME_MAX_LENGTH = 100

/** 名前が空のときに出すメッセージ（サーバーのメッセージとそろえる） */
export const NAME_REQUIRED_MESSAGE = 'リストの名前を入力してください'

/** 名前が長すぎるときに出すメッセージ（サーバーのメッセージとそろえる） */
export const NAME_TOO_LONG_MESSAGE = `リストの名前は${NAME_MAX_LENGTH}文字以内で入力してください`

/**
 * リストの名前をチェックし、送れないときはそのメッセージを返す。送れるときは null。
 * 長さは、前後の空白を取り除いたあとの文字の数で数える。
 */
export function listNameError(name: string): string | null {
  if (name.trim() === '') return NAME_REQUIRED_MESSAGE
  if (countChars(name) > NAME_MAX_LENGTH) return NAME_TOO_LONG_MESSAGE
  return null
}
