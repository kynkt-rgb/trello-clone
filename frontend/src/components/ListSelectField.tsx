import type { BoardList } from '../types'
import styles from './CardForm.module.css'

type Props = {
  lists: BoardList[]
  value: number
  onChange: (listId: number) => void
}

/** カードを入れるリストを選ぶ欄（新規登録フォームと、詳細ダイアログの編集で使う） */
export function ListSelectField({ lists, value, onChange }: Props) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>リスト</span>
      <select
        className={styles.input}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {lists.map((list) => (
          <option key={list.id} value={list.id}>
            {list.name}
          </option>
        ))}
      </select>
    </label>
  )
}
