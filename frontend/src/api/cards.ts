import type { Card, NewCard } from '../types'
import { errorMessage, readJson, request } from './http'

/**
 * リストの一番下にカードを作り、データベースに保存する（UC-02 カードを追加する）。
 * サーバーが保存したカード（id・position 付き）を返す。
 * 保存できなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function createCard(listId: number, card: NewCard): Promise<Card> {
  const response = await request(`/api/lists/${listId}/cards`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(card),
  })
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'カードを登録できませんでした'))
  }
  return readJson<Card>(response, '登録したカードのデータを読み取れませんでした。')
}
