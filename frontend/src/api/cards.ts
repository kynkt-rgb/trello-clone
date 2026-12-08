import type { Card, CardInput } from '../types'
import { errorMessage, readJson, request } from './http'

/**
 * リストの一番下にカードを作り、データベースに保存する（UC-02 カードを追加する）。
 * サーバーが保存したカード（id・position 付き）を返す。
 * 保存できなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function createCard(listId: number, card: CardInput): Promise<Card> {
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

/**
 * カードのタイトル・詳細・優先順位・期限を書き換え、データベースに保存する（UC-08 カードを編集する）。
 * 4 つの項目はすべて送った値に置き換わる（null は「設定なし」）。サーバーが保存したカードを返す。
 * 保存できなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function updateCard(id: number, card: CardInput): Promise<Card> {
  const response = await request(`/api/cards/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(card),
  })
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'カードを保存できませんでした'))
  }
  return readJson<Card>(response, '保存したカードのデータを読み取れませんでした。')
}

/**
 * カードを、指定したリストの指定した位置へ移し、データベースに保存する（UC-04 カードを移動する）。
 * position は移すカードを抜いたあとの並びで数える（0 が一番上）。
 * サーバーが返す、移動元と移動先のリストのカードすべて（リストの id の順・上から順）を返す。
 * 保存できなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function moveCard(id: number, listId: number, position: number): Promise<Card[]> {
  const response = await request(`/api/cards/${id}/move`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ listId, position }),
  })
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'カードを移動できませんでした'))
  }
  const body = await readJson<{ cards: Card[] }>(
    response,
    '移動したカードのデータを読み取れませんでした。',
  )
  return body.cards
}

/**
 * カードをデータベースから消す（UC-03 カードを削除する）。物理削除なので元には戻せない。
 * サーバーは同じリストの残りのカードを上に詰めて並べ直す（返すデータはない）。
 * 消せなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function deleteCard(id: number): Promise<void> {
  const response = await request(`/api/cards/${id}`, { method: 'DELETE' })
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'カードを削除できませんでした'))
  }
}

/**
 * リストのカードを、送った id の順に並べ直し、データベースに保存する（UC-09 カードを並び替える）。
 * cardIds には、そのリストのカードの id すべてを、並べ終わった順（上から）に入れる。
 * サーバーが返す、並べ直したリストのカード（上から順）を返す。
 * 保存できなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function reorderCards(listId: number, cardIds: number[]): Promise<Card[]> {
  const response = await request(`/api/lists/${listId}/card-order`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cardIds }),
  })
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'カードを並び替えられませんでした'))
  }
  const body = await readJson<{ cards: Card[] }>(
    response,
    '並び替えたカードのデータを読み取れませんでした。',
  )
  return body.cards
}
