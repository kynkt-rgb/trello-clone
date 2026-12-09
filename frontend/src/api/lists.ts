import type { BoardList } from '../types'
import { errorMessage, readJson, request } from './http'

/**
 * ボードの一番右にリストを作り、データベースに保存する（UC-05 リストを追加する）。
 * サーバーが保存したリスト（id・position 付き。名前は前後の空白を取り除いたもの）を返す。
 * 保存できなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function createList(name: string): Promise<BoardList> {
  const response = await request('/api/lists', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'リストを追加できませんでした'))
  }
  return readJson<BoardList>(response, '追加したリストのデータを読み取れませんでした。')
}

/**
 * リストの名前を書き換え、データベースに保存する（UC-06 リストの名前を変える）。
 * サーバーが保存したリスト（名前は前後の空白を取り除いたもの）を返す。
 * 保存できなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function updateList(id: number, name: string): Promise<BoardList> {
  const response = await request(`/api/lists/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'リストの名前を変えられませんでした'))
  }
  return readJson<BoardList>(response, '名前を変えたリストのデータを読み取れませんでした。')
}

/**
 * リストを中のカードごとデータベースから消す（UC-07 リストを削除する）。物理削除なので元には戻せない。
 * サーバーは残りのリストを左に詰めて並べ直す（返すデータはない）。
 * 消せなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function deleteList(id: number): Promise<void> {
  const response = await request(`/api/lists/${id}`, { method: 'DELETE' })
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'リストを削除できませんでした'))
  }
}

/**
 * リストを、送った id の順（左から）に並べ直して、データベースに保存する（UC-11 リストを並べ替える）。
 * サーバーが並べ直したあとのすべてのリスト（左から順）を返す。
 * 保存できなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function reorderLists(listIds: number[]): Promise<BoardList[]> {
  const response = await request('/api/board/list-order', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ listIds }),
  })
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'リストを並べ替えられませんでした'))
  }
  const data = await readJson<{ lists: BoardList[] }>(
    response,
    '並べ替えたリストのデータを読み取れませんでした。',
  )
  return data.lists
}
