import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react'
import styles from './Modal.module.css'

type Props = {
  /** 確認だけのダイアログ（DL-01）は 'alertdialog' */
  role?: 'dialog' | 'alertdialog'
  /** 見出しの id（ダイアログの名前として読み上げる） */
  labelledBy: string
  /** 説明の文の id */
  describedBy?: string
  /** 白い箱（ダイアログの中身）の見た目 */
  className: string
  /** Esc を押したときに呼ぶ。閉じる・編集をやめる、などは呼び出し側で決める */
  onEscape: () => void
  /** ダイアログの外（暗くなっている部分）を押したときに呼ぶ。渡さなければ何もしない */
  onBackdropClick?: () => void
  children: ReactNode
}

/**
 * 画面の上に重ねて出すダイアログの共通部品（DL-01〜DL-03 で使う）。
 * ブラウザ標準の <dialog> を showModal() で開くので、開いている間は
 * - Tab・Shift+Tab のフォーカスがダイアログの中だけを回る
 * - 後ろのボードは押せず、読み上げもされない
 * - 後ろは ::backdrop で暗くなる
 *
 * 中身は、showModal() で開いたあとに画面に出す。開く前の <dialog> の中身は見えないので、
 * 先に出すと autoFocus でフォーカスを入れられないため。
 * ダイアログを閉じるときは、呼び出し側でこの部品を画面から消す（消すときに close() する）。
 */
export function Modal({
  role = 'dialog',
  labelledBy,
  describedBy,
  className,
  onEscape,
  onBackdropClick,
  children,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [opened, setOpened] = useState(false)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    // 開いてから中身を出す（上のコメントを参照）。画面に描く前なので、ちらつかない
    setOpened(true)
    return () => dialog.close()
  }, [])

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Escape') return
    // ブラウザが自分でダイアログを閉じないようにし、どうするかは呼び出し側に任せる
    event.preventDefault()
    event.stopPropagation()
    onEscape()
  }

  // フォーカスがダイアログの中にないとき（中の文字を押したときなど）の Esc は、keydown ではなくここに来る
  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault()
    onEscape()
  }

  // 暗い部分を押すと、<dialog> 要素そのものが押されたことになる（中身の白い箱の上なら、箱の中の要素になる）
  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onBackdropClick?.()
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      role={role === 'alertdialog' ? 'alertdialog' : undefined}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onKeyDown={handleKeyDown}
      onCancel={handleCancel}
      onClick={handleClick}
    >
      {opened && <div className={className}>{children}</div>}
    </dialog>
  )
}
