import { describe, expect, it } from 'vitest'
import { cardNames, matchingCards } from './cardNames'

describe('cardNames', () => {
  it('still offers the cards after the estimates were emptied on the 1st', () => {
    expect(cardNames([], [{ userExpenseName: 'HDFC' }, { userExpenseName: 'ICICI' }], [])).toEqual(['HDFC', 'ICICI'])
  })

  it('keeps two cards whose names differ only in capitals', () => {
    expect(cardNames([{ cardName: 'Hdfc' }, { cardName: 'Hdfc ' }], [{ userExpenseName: 'HDFC' }], [])).toEqual(['Hdfc', 'HDFC'])
  })

  it('adds cards paid in earlier months, newest first, without bank statement lines or repeats', () => {
    const paid = [
      { name: 'SBI', date: '2026-10-01' },
      { name: 'Axis', date: '2026-11-01' },
      { name: 'hdfc', date: '2026-12-01' },
      { name: 'IB BILLPAY DR-HDFC8E', date: '2026-12-24' },
    ]
    expect(cardNames([], [{ userExpenseName: 'HDFC' }], paid)).toEqual(['HDFC', 'Axis', 'SBI'])
  })
})

describe('matchingCards', () => {
  it('ignores capitals and shows everything for an empty box', () => {
    expect(matchingCards(['HDFC', 'Hdfc', 'ICICI'], 'hd')).toEqual(['HDFC', 'Hdfc'])
    expect(matchingCards(['HDFC', 'ICICI'], ' ')).toEqual(['HDFC', 'ICICI'])
  })
})
