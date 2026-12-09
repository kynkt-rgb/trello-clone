import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  cardFormError,
  EMPTY_CARD_FORM,
  formValuesToCardInput,
  TEXT_REQUIRED_MESSAGE,
  TEXT_TOO_LONG_MESSAGE,
} from '../board/cardForm'
import type { CardInput, Priority, Repeat } from '../types'
import styles from './AddCardForm.module.css'
import { PriorityButtons } from './PriorityButtons'
import { RepeatButtons } from './RepeatButtons'

type Props = {
  /** リストの名前（入力欄の読み上げに使う） */
  listName: string
  /**
   * 「追加」を押したときに呼ぶ（タイトルは前後の空白を取り除いたもの。優先度・繰り返すかは選んだもの。詳細・期限は「設定なし」）。
   * 保存に失敗したら Error を投げる（そのメッセージをフォームに出す）。
   */
  onAdd: (card: CardInput) => Promise<void>
}

/**
 * リストの一番下の「＋ カードを追加」（docs/screens.md 2-2 No.7、UC-02 カードを追加する）。
 * 押すと、タイトルの入力欄・優先度のボタン（はじめは「なし」）・繰り返しのボタン（はじめは「しない」）・「追加」ボタンに変わり、入力欄にカーソルが入る。
 * Enter か「追加」で、選んだ優先度・繰り返しで、このリストの一番下にカードを作って閉じる。Esc で何もせずに閉じる。
 * 閉じたら「＋ カードを追加」ボタンにフォーカスを戻す。
 */
export function AddCardForm({ listName, onAdd }: Props) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [priority, setPriority] = useState<Priority | ''>('')
  const [repeat, setRepeat] = useState<Repeat | ''>('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const openButtonRef = useRef<HTMLButtonElement>(null)

  // 閉じたら「＋ カードを追加」ボタンにフォーカスを戻す（最初に画面を出したときは何もしない）
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !open) openButtonRef.current?.focus()
    wasOpen.current = open
  }, [open])

  function close() {
    setOpen(false)
    setText('')
    setPriority('')
    setRepeat('')
    setError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const values = { ...EMPTY_CARD_FORM, text, priority, repeat }
    const invalid = cardFormError(values)
    if (invalid !== null) {
      setError(invalid)
      inputRef.current?.focus()
      return
    }
    const card = formValuesToCardInput(values)

    setError(null)
    setSaving(true)
    try {
      await onAdd(card)
      close()
    } catch (e: unknown) {
      // 入力した文字は残したまま、メッセージを出す
      setError(e instanceof Error ? e.message : 'カードを登録できませんでした。')
      inputRef.current?.focus()
    } finally {
      setSaving(false)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Escape' && !saving) {
      event.preventDefault()
      close()
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        ref={openButtonRef}
        className={styles.openButton}
        onClick={() => setOpen(true)}
      >
        ＋ カードを追加
      </button>
    )
  }

  return (
    <form
      className={styles.form}
      onSubmit={(event) => void handleSubmit(event)}
      onKeyDown={handleKeyDown}
      noValidate
    >
      <input
        ref={inputRef}
        className={styles.input}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="カードの内容を入力"
        aria-label={`「${listName}」に追加するカードのタイトル`}
        aria-invalid={error === TEXT_REQUIRED_MESSAGE || error === TEXT_TOO_LONG_MESSAGE}
        autoFocus
      />
      <PriorityButtons value={priority} onChange={setPriority} />
      <RepeatButtons value={repeat} onChange={setRepeat} />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={styles.submit} disabled={saving}>
          {saving ? '追加中…' : '追加'}
        </button>
        <span className={styles.hint}>Esc で閉じる</span>
      </div>
    </form>
  )
}
