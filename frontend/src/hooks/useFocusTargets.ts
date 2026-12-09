import { useState, type RefCallback } from 'react'

/**
 * フォーカスを戻す先になるボタンを覚えておくための ref。ボードの中のボタンに付ける。
 * カードとリストの ref は id ごとに同じ関数を返す（描き直すたびに付け直さないように）。
 */
export type FocusTargetRefs = {
  /** カードのタイトルのボタン（詳細ダイアログを閉じたときの戻り先） */
  cardButton: (cardId: number) => RefCallback<HTMLButtonElement>
  /** リストの「×」ボタン（リスト削除の確認ダイアログをやめたときの戻り先） */
  deleteListButton: (listId: number) => RefCallback<HTMLButtonElement>
  /** 「＋ リストを追加」ボタン（リストを消したあとの移り先） */
  addListButton: RefCallback<HTMLButtonElement>
}

export type FocusTargets = {
  refs: FocusTargetRefs
  focusCardButton: (cardId: number) => void
  focusDeleteListButton: (listId: number) => void
  focusAddListButton: () => void
}

/** id ごとにボタンを覚えておく入れ物 */
function createButtonMap() {
  const buttons = new Map<number, HTMLButtonElement>()
  const refs = new Map<number, RefCallback<HTMLButtonElement>>()
  return {
    ref(id: number): RefCallback<HTMLButtonElement> {
      let ref = refs.get(id)
      if (!ref) {
        // 画面から消えたら null で呼ばれる。カードを別のリストへ移したときは、古いボタンを消してから新しいボタンを覚える
        ref = (button) => {
          if (button) buttons.set(id, button)
          else buttons.delete(id)
        }
        refs.set(id, ref)
      }
      return ref
    },
    focus(id: number) {
      buttons.get(id)?.focus()
    },
  }
}

/** フォーカスを戻す先の入れ物を作る（React の外でも使える形にしておく） */
export function createFocusTargets(): FocusTargets {
  const cardButtons = createButtonMap()
  const deleteListButtons = createButtonMap()
  let addListButton: HTMLButtonElement | null = null
  return {
    refs: {
      cardButton: (cardId) => cardButtons.ref(cardId),
      deleteListButton: (listId) => deleteListButtons.ref(listId),
      addListButton: (button) => {
        addListButton = button
      },
    },
    focusCardButton: (cardId) => cardButtons.focus(cardId),
    focusDeleteListButton: (listId) => deleteListButtons.focus(listId),
    focusAddListButton: () => addListButton?.focus(),
  }
}

/**
 * ダイアログを閉じたあとにフォーカスを戻す先を、ref で覚えておく。
 * DOM を探す（document.querySelector）代わりに、ボタンに refs の ref を付けておき、focus〜 で移す。
 */
export function useFocusTargets(): FocusTargets {
  // 画面を出している間ずっと同じ入れ物を使う
  const [targets] = useState(createFocusTargets)
  return targets
}
