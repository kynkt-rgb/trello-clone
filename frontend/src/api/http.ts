/**
 * fetch を呼ぶ。サーバーにつながらないとき（ネットワークのエラー）は、
 * 画面にそのまま出せる日本語のメッセージで Error を投げる。
 */
export async function request(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init)
  } catch {
    throw new Error(
      'サーバーにつながりませんでした。バックエンドが起動しているか確認してください。',
    )
  }
}

/**
 * エラーのときのメッセージを作る。
 * サーバーは { "message": "..." } の形で理由を返す（docs/data.md「エラーのとき」）ので、あればそれを使う。
 * なければ「<fallback>（エラー 502）。」の形にする。
 */
export async function errorMessage(response: Response, fallback: string): Promise<string> {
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
  return `${fallback}（エラー ${response.status}）。`
}

/**
 * 成功したレスポンスの本文を JSON として読む。
 * 200 でも JSON でないとき（proxy の設定がなく、画面の HTML が返ってきたときなど）は、そのメッセージで Error を投げる。
 */
export async function readJson<T>(response: Response, message: string): Promise<T> {
  try {
    return (await response.json()) as T
  } catch {
    throw new Error(message)
  }
}
