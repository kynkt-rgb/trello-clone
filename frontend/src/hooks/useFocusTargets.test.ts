import { describe, expect, it } from 'vitest'
import { createFocusTargets } from './useFocusTargets'

function addButton(): HTMLButtonElement {
  const button = document.createElement('button')
  document.body.append(button)
  return button
}

describe('createFocusTargets', () => {
  it('ref を付けたカードのボタンに、id でフォーカスを移せる', () => {
    const targets = createFocusTargets()
    const first = addButton()
    const second = addButton()
    targets.refs.cardButton(1)(first)
    targets.refs.cardButton(2)(second)

    targets.focusCardButton(2)
    expect(second).toHaveFocus()
    targets.focusCardButton(1)
    expect(first).toHaveFocus()
  })

  it('同じ id には同じ ref を返す（描き直すたびに付け直さない）', () => {
    const targets = createFocusTargets()
    expect(targets.refs.cardButton(1)).toBe(targets.refs.cardButton(1))
    expect(targets.refs.deleteListButton(1)).toBe(targets.refs.deleteListButton(1))
    expect(targets.refs.cardButton(1)).not.toBe(targets.refs.deleteListButton(1))
  })

  it('カードが別のリストへ移って作り直されたら、新しいボタンにフォーカスを移す', () => {
    const targets = createFocusTargets()
    const oldButton = addButton()
    const newButton = addButton()
    const ref = targets.refs.cardButton(1)
    ref(oldButton)
    // React は、古いボタンを null で外してから、新しいボタンを付ける
    ref(null)
    ref(newButton)

    targets.focusCardButton(1)
    expect(newButton).toHaveFocus()
  })

  it('画面から消えたボタンや、知らない id では何もしない', () => {
    const targets = createFocusTargets()
    const button = addButton()
    targets.refs.deleteListButton(1)(button)
    targets.refs.deleteListButton(1)(null)
    const other = addButton()
    other.focus()

    targets.focusDeleteListButton(1)
    targets.focusCardButton(99)
    expect(other).toHaveFocus()
  })

  it('「＋ リストを追加」ボタンにフォーカスを移せる', () => {
    const targets = createFocusTargets()
    const button = addButton()
    targets.refs.addListButton(button)

    targets.focusAddListButton()
    expect(button).toHaveFocus()
  })
})
