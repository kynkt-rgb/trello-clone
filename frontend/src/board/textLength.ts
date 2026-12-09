/**
 * 入力した文字の数（docs/data.md「6. 入力のチェック」と、サーバーの @MaxChars と同じ数え方）。
 * - 前後の空白は数えない（保存するときに取り除くため）
 * - 絵文字なども 1 文字として数える
 *
 * 入力欄の maxLength や String の length は、前後の空白も数え、絵文字などを 2 文字と数えるので使わない。
 */
export function countChars(text: string): number {
  return Array.from(text.trim()).length
}
