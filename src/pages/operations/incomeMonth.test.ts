import { describe, expect, it } from 'vitest'
import { notBefore, sameDayIn } from './incomeMonth'

describe('income estimate months', () => {
  it('opens last month\'s estimate in this month, also across the new year', () => {
    expect(notBefore('2027-01-01', { month: 'December', year: '2026', receivedDate: '2026-12-29' }))
      .toEqual({ month: 'January', year: '2027', receivedDate: '2027-01-29' })
  })

  it('leaves this month and later ones alone', () => {
    const form = { month: 'February', year: '2027', receivedDate: '2027-02-03' }
    expect(notBefore('2027-01-01', form)).toBe(form)
    expect(notBefore('2027-02-28', form)).toBe(form)
  })

  it('keeps the day, or takes the last one of a shorter month', () => {
    expect(sameDayIn('2027-01-31', 'February', '2027')).toBe('2027-02-28')
    expect(sameDayIn('2027-01-25', 'March', '2027')).toBe('2027-03-25')
  })
})
