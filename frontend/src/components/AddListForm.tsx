import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import styles from './AddListForm.module.css'

/** 名前が空のときに出すメッセージ（サーバーのメッセージとそろえる） */
const NAME_REQUIRED_MESSAGE = 'リストの名前を入力してください'

/** リストの名前の長さの上限（docs/data.md「6. 入力のチェック」） */
const NAME_MAX_LENGTH = 100

type Props = {
  /**
   * 「追加」を押したときに呼ぶ（名前は前後の空白を取り除いたもの）。
   * 保存に失敗したら Error を投げる（そのメッセージをフォームに出す）。
   */
  onAdd: (name: string) => Promise<void>
}

/**
 * ボードの一番右の「＋ リストを追加」（docs/screens.md 2-2 No.8、UC-05 リストを追加する）。
 * 押すと名前の入力欄と「追加」「キャンセル」に変わる。Enter か「追加」で一番右にリストを作る。
 * 続けて追加できるよう、作ったあとも入力欄は開いたまま空にする。Esc か「キャンセル」で閉じる。
 */
export function AddListForm({ onAdd }: Props) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // リストを足した回数。足したリストが画面に出たあとで、入力欄までスクロールするきっかけにする
  const [addedCount, setAddedCount] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const openButtonRef = useRef<HTMLButtonElement>(null)

  // 閉じたら「＋ リストを追加」ボタンにフォーカスを戻す（最初に画面を出したときは何もしない）
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !open) openButtonRef.current?.focus()
    wasOpen.current = open
  }, [open])

  // 足したリストの右へフォームがずれるので、画面を書き換えたあとで、フォームが見えるところまでスクロールする
  useEffect(() => {
    if (addedCount > 0) formRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [addedCount])

  function close() {
    setOpen(false)
    setName('')
    setError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const trimmed = name.trim()
    if (trimmed === '') {
      setError(NAME_REQUIRED_MESSAGE)
      inputRef.current?.focus()
      return
    }

    setError(null)
    setSaving(true)
    try {
      await onAdd(trimmed)
      setName('')
      setAddedCount((count) => count + 1)
    } catch (e: unknown) {
      // 入力した名前は残したまま、メッセージを出す
      setError(e instanceof Error ? e.message : 'リストを追加できませんでした。')
    } finally {
      setSaving(false)
      inputRef.current?.focus()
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
        // リストを消したあと、このボタンを探してフォーカスを移すための印
        data-add-list-button
        onClick={() => setOpen(true)}
      >
        ＋ リストを追加
      </button>
    )
  }

  return (
    <form
      ref={formRef}
      className={styles.form}
      onSubmit={(event) => void handleSubmit(event)}
      onKeyDown={handleKeyDown}
      noValidate
    >
      <input
        ref={inputRef}
        className={styles.input}
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="リストの名前"
        aria-label="リストの名前"
        aria-invalid={error === NAME_REQUIRED_MESSAGE}
        maxLength={NAME_MAX_LENGTH}
        autoFocus
      />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={styles.submit} disabled={saving}>
          {saving ? '追加中…' : '追加'}
        </button>
        <button type="button" className={styles.cancel} onClick={close} disabled={saving}>
          キャンセル
        </button>
      </div>
    </form>
  )
}
