import { describe, expect, it } from 'vitest'
import type { Card } from '../types'
import { cardFormError, cardToFormValues, EMPTY_CARD_FORM, formValuesToCardInput } from './cardForm'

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
      repeat: null,
    }
    expect(cardToFormValues(card)).toEqual({
      text: '買い物',
      description: '',
      priority: 'high',
      due: '',
      repeat: '',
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
        repeat: 'every_other_day',
      }),
    ).toEqual({
      text: '牛乳を買う',
      description: '低脂肪のもの',
      priority: 'low',
      due: '2026-12-24',
      repeat: 'every_other_day',
    })
  })

  it('空の詳細・優先順位・期限は null（設定なし）にする', () => {
    expect(formValuesToCardInput({ ...EMPTY_CARD_FORM, text: '散歩', description: '  ' })).toEqual({
      text: '散歩',
      description: null,
      priority: null,
      due: null,
      repeat: null,
    })
  })
})

describe('cardFormError', () => {
  it('送れるときは null', () => {
    expect(cardFormError({ ...EMPTY_CARD_FORM, text: '散歩' })).toBeNull()
  })

  it('タイトルが空（空白だけ）なら、入力を促すメッセージ', () => {
    expect(cardFormError({ ...EMPTY_CARD_FORM, text: '   ' })).toBe('タイトルを入力してください')
  })

  it('タイトルは前後の空白を除き、絵文字も 1 文字として数えて 500 文字まで', () => {
    expect(cardFormError({ ...EMPTY_CARD_FORM, text: '😀'.repeat(500) })).toBeNull()
    expect(cardFormError({ ...EMPTY_CARD_FORM, text: `  ${'あ'.repeat(500)}  ` })).toBeNull()
    expect(cardFormError({ ...EMPTY_CARD_FORM, text: '😀'.repeat(501) })).toBe(
      'タイトルは500文字以内で入力してください',
    )
  })

  it('詳細も同じ数え方で 2000 文字まで', () => {
    const values = { ...EMPTY_CARD_FORM, text: '散歩' }
    expect(cardFormError({ ...values, description: '😀'.repeat(2000) })).toBeNull()
    expect(cardFormError({ ...values, description: '😀'.repeat(2001) })).toBe(
      '詳細は2000文字以内で入力してください',
    )
  })
})
