import { describe, expect, it } from 'vitest'
import { listNameError } from './listName'
import { countChars } from './textLength'

describe('countChars', () => {
  it('前後の空白は数えず、絵文字なども 1 文字として数える', () => {
    expect(countChars('  あいう  ')).toBe(3)
    expect(countChars('😀👍🏻')).toBe(3) // 👍🏻 は「👍」と肌の色の 2 文字
    expect('😀'.length).toBe(2) // String の length だと 2 文字になる
  })
})

describe('listNameError', () => {
  it('送れるときは null', () => {
    expect(listNameError('あとで')).toBeNull()
    expect(listNameError('😀'.repeat(100))).toBeNull()
    expect(listNameError(`  ${'あ'.repeat(100)}  `)).toBeNull()
  })

  it('空（空白だけ）なら、入力を促すメッセージ', () => {
    expect(listNameError('   ')).toBe('リストの名前を入力してください')
  })

  it('前後の空白を除いて 100 文字より長ければ、長すぎるメッセージ', () => {
    expect(listNameError('😀'.repeat(101))).toBe('リストの名前は100文字以内で入力してください')
  })
})
