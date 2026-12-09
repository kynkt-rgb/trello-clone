// テストで toBeInTheDocument() などの便利な確認方法を使えるようにする
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// テストごとに描画した画面を片付ける。
// Vitest の globals を使っていないので、React Testing Library の自動の片付けが動かず、ここで登録する
afterEach(() => {
  cleanup()
})

// jsdom には <dialog> の showModal()・close() がないので、open 属性を付け外しするだけの代わりを入れる。
// （フォーカスをダイアログの中に閉じ込める動きは jsdom では確かめられないので、ブラウザで確かめる）
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.open) return
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}
