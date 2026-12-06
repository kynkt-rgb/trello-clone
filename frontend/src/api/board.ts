import type { Board } from '../types'
import { errorMessage, readJson, request } from './http'

/**
 * ボード全体（すべてのリストとカード）を読み込む（UC-01 ボードを見る）。
 * 読み込めなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function fetchBoard(): Promise<Board> {
  const response = await request('/api/board')
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'ボードを読み込めませんでした'))
  }
  return readJson<Board>(response, 'ボードのデータを読み取れませんでした。')
}
