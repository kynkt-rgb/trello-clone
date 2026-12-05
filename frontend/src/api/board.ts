import type { Board } from '../types'

/**
 * ボード全体（すべてのリストとカード）を読み込む（UC-01 ボードを見る）。
 * 読み込めなかったときは、画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function fetchBoard(): Promise<Board> {
  let response: Response
  try {
    response = await fetch('/api/board')
  } catch {
    // サーバーにつながらないとき（ネットワークのエラー）
    throw new Error(
      'サーバーにつながりませんでした。バックエンドが起動しているか確認してください。',
    )
  }

  if (!response.ok) {
    throw new Error(await errorMessage(response))
  }
  try {
    return (await response.json()) as Board
  } catch {
    // 200 でも JSON でないとき（proxy の設定がなく、画面の HTML が返ってきたときなど）
    throw new Error('ボードのデータを読み取れませんでした。')
  }
}

/**
 * エラーのときのメッセージを作る。
 * サーバーは { "message": "..." } の形で理由を返す（docs/data.md「エラーのとき」）ので、あればそれを使う。
 */
async function errorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    if (
      typeof body === 'object' &&
      body !== null &&
      'message' in body &&
      typeof body.message === 'string'
    ) {
      return body.message
    }
  } catch {
    // 本文が JSON でないとき（バックエンドが止まっていて Vite が 502 を返したときなど）は下のメッセージにする
  }
  return `ボードを読み込めませんでした（エラー ${response.status}）。`
}
