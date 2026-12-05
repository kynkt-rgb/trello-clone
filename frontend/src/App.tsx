import { useEffect, useState } from 'react'
import { fetchBoard } from './api/board'
import styles from './App.module.css'
import { Board } from './components/Board'
import { Header } from './components/Header'
import type { Board as BoardData } from './types'

/** 読み込みの状態。読み込み中・失敗・成功のどれか */
type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; board: BoardData }

/**
 * アプリ全体の入口（SC-01 ボード画面）。
 * 画面を開いたら GET /api/board でリストとカードを読み込み、ボードとして表示する（UC-01 ボードを見る）。
 */
function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  // 「再読み込み」を押すたびに 1 増やし、読み込みをやり直すきっかけにする
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    // 画面が消えたあと（開発中の StrictMode で 2 回動いたときなど）に届いた結果は使わない
    let ignore = false
    fetchBoard()
      .then((board) => {
        if (!ignore) setState({ status: 'success', board })
      })
      .catch((error: unknown) => {
        if (ignore) return
        const message = error instanceof Error ? error.message : 'ボードを読み込めませんでした。'
        setState({ status: 'error', message })
      })
    return () => {
      ignore = true
    }
  }, [reloadCount])

  function reload() {
    setState({ status: 'loading' })
    setReloadCount((count) => count + 1)
  }

  return (
    <>
      <Header />
      {state.status === 'loading' && <p className={styles.message}>読み込み中…</p>}
      {state.status === 'error' && (
        <div className={styles.error} role="alert">
          <p className={styles.errorText}>{state.message}</p>
          <button type="button" className={styles.reloadButton} onClick={reload}>
            再読み込み
          </button>
        </div>
      )}
      {state.status === 'success' && <Board board={state.board} />}
    </>
  )
}

export default App
