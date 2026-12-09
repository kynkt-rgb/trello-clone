import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { NAME_TOO_LONG_MESSAGE, listNameError } from '../board/listName'
import styles from './ListColumn.module.css'

type Props = {
  name: string
  /**
   * 書き換えた名前を決定したときに呼ぶ（前後の空白を取り除いたもの）。
   * 空のときと、変えていないときは呼ばない。
   */
  onRename: (name: string) => void
}

/**
 * リストのタイトル（docs/screens.md 2-2 No.3、UC-06 リストの名前を変える）。
 * 押すと名前を書き換える入力欄に変わる。Enter か入力欄の外をクリックで決定し、Esc で取り消す。
 * 空（空白だけ）にしたときと、変えていないときは、何も送らずに元の名前に戻す。
 * 長すぎるとき（前後の空白を除いて 100 文字より長い）は、送らずにメッセージを出し、入力欄のままにする。
 */
export function ListTitle({ name, onRename }: Props) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(name)
  const [error, setError] = useState<string | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  // Enter・Esc で閉じたときは true にする。閉じるときに入力欄の外へフォーカスが移って、もう一度決定しないようにする
  const finished = useRef(false)
  // Enter・Esc で閉じたら、タイトルのボタンにフォーカスを戻す（外をクリックしたときは、押した場所のままにする）
  const returnFocus = useRef(false)

  useEffect(() => {
    if (!editing && returnFocus.current) {
      returnFocus.current = false
      buttonRef.current?.focus()
    }
  }, [editing])

  function startEditing() {
    finished.current = false
    setValue(name)
    setError(null)
    setEditing(true)
  }

  function finish(save: boolean) {
    if (finished.current) return
    const trimmed = value.trim()
    const changed = save && trimmed !== '' && trimmed !== name
    if (changed && listNameError(value) === NAME_TOO_LONG_MESSAGE) {
      // 送らずに入力欄のままにする（フォーカスも入力欄に残す）
      setError(NAME_TOO_LONG_MESSAGE)
      returnFocus.current = false
      return
    }
    finished.current = true
    setEditing(false)
    setError(null)
    if (changed) onRename(trimmed)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      // 日本語の変換を決める Enter では決定しない
      event.preventDefault()
      returnFocus.current = true
      finish(true)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      returnFocus.current = true
      finish(false)
    }
  }

  if (editing) {
    return (
      <div className={styles.titleEditor}>
        <input
          className={styles.titleInput}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => finish(true)}
          onFocus={(event) => event.target.select()}
          aria-label="リストの新しい名前"
          // 入力欄の中で文字を選ぶためにドラッグしても、リストのドラッグを始めないようにする
          onPointerDown={(event) => event.stopPropagation()}
          aria-invalid={error !== null}
          autoFocus
        />
        {error && (
          <p className={styles.titleError} role="alert">
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <h2 className={styles.title}>
      <button
        type="button"
        ref={buttonRef}
        className={styles.titleButton}
        title="押すと名前を変えられます"
        onClick={startEditing}
      >
        {name}
      </button>
    </h2>
  )
}
