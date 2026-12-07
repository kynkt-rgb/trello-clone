import { describe, expect, it } from 'vitest'
import type { Card } from '../types'
import { cardToFormValues, EMPTY_CARD_FORM, formValuesToCardInput } from './cardForm'

describe('cardToFormValues', () => {
  it('カードの内容を入力欄に入れる。設定なし（null）は空の文字にする', () => {
    const card: Card = {
      id: 1,
      text: '買い物',
      description: null,
      listId: 1,
      position: 0,
      priority: 'high',
      due: null,
    }
    expect(cardToFormValues(card)).toEqual({
      text: '買い物',
      description: '',
      priority: 'high',
      due: '',
    })
  })
})

describe('formValuesToCardInput', () => {
  it('前後の空白を取り除いて、送る形にする', () => {
    expect(
      formValuesToCardInput({
        text: ' 牛乳を買う ',
        description: ' 低脂肪のもの\n',
        priority: 'low',
        due: '2026-12-24',
      }),
    ).toEqual({
      text: '牛乳を買う',
      description: '低脂肪のもの',
      priority: 'low',
      due: '2026-12-24',
    })
  })

  it('空の詳細・優先順位・期限は null（設定なし）にする', () => {
    expect(formValuesToCardInput({ ...EMPTY_CARD_FORM, text: '散歩', description: '  ' })).toEqual({
      text: '散歩',
      description: null,
      priority: null,
      due: null,
    })
  })

  it('タイトルが空（空白だけ）なら null を返す', () => {
    expect(formValuesToCardInput({ ...EMPTY_CARD_FORM, text: '   ' })).toBeNull()
  })
})
