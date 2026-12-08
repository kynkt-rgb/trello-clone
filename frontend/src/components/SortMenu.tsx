import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { SORT_LABELS, type SortKey } from '../board/sortCards'
import styles from './SortMenu.module.css'

type Props = {
  /** リストの名前（ボタンの読み上げに使う） */
  listName: string
  /** 並べ直すカードが 2 枚より少ないときは true（ボタンを押せない） */
  disabled: boolean
  /** メニューで並べ方を選んだときに呼ぶ */
  onSort: (key: SortKey) => void
}

const KEYS: SortKey[] = ['priority', 'due']

/**
 * リストの並び替えボタン（⇅）と、並び替えメニュー（docs/screens.md 2-2 No.10・No.11、UC-09）。
 * - 「⇅」を押すとメニューを開き、もう一度押すと閉じる
 * - 「優先順位順」「期限順」を選ぶと onSort を呼んでメニューを閉じる
 * - メニューの外をクリック・Esc なら、何もせずに閉じる
 * キーボードでは、開いたときに 1 つ目の項目にフォーカスが入り、↑↓ で項目を移れる。閉じたら「⇅」にフォーカスを戻す。
 */
export function SortMenu({ listName, disabled, onSort }: Props) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])

  // 開いたら 1 つ目の項目にフォーカスを入れる
  useEffect(() => {
    if (open) itemRefs.current[0]?.focus()
  }, [open])

  // 開いている間、メニューの外を押したら閉じる（ほかの場所を押した動きはそのまま通す）
  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  function close() {
    setOpen(false)
    buttonRef.current?.focus()
  }

  function select(key: SortKey) {
    close()
    onSort(key)
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = itemRefs.current.filter((item) => item !== null)
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      items[(index + 1) % items.length]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      items[(index - 1 + items.length) % items.length]?.focus()
    } else if (event.key === 'Tab') {
      // メニューの外へフォーカスが移るときは閉じる
      setOpen(false)
    }
  }

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        type="button"
        ref={buttonRef}
        className={styles.button}
        aria-label={`「${listName}」のカードを並び替える`}
        title={disabled ? '並び替えるには、カードが 2 枚以上必要です' : '並び替え'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
      >
        ⇅
      </button>
      {open && (
        <div
          id={menuId}
          className={styles.menu}
          role="menu"
          aria-label="並び替え"
          onKeyDown={handleMenuKeyDown}
        >
          {KEYS.map((key, i) => (
            <button
              key={key}
              type="button"
              role="menuitem"
              ref={(element) => {
                itemRefs.current[i] = element
              }}
              className={styles.item}
              onClick={() => select(key)}
            >
              {SORT_LABELS[key]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
