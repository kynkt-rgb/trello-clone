// テストで toBeInTheDocument() などの便利な確認方法を使えるようにする
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// テストごとに描画した画面を片付ける。
// Vitest の globals を使っていないので、React Testing Library の自動の片付けが動かず、ここで登録する
afterEach(() => {
  cleanup()
})
