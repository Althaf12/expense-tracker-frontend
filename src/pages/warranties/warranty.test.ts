import { describe, expect, it } from 'vitest'
import { addMonths, daysBetween, timeLeft, warrantyState } from './warranty'

describe('addMonths', () => {
  it('keeps the day, or takes the last one of a shorter month', () => {
    expect(addMonths('2026-10-05', 12)).toBe('2027-10-05')
    expect(addMonths('2026-10-05', 6)).toBe('2027-04-05')
    expect(addMonths('2026-12-31', 6)).toBe('2027-06-30')
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28')
    expect(addMonths('2026-12-15', 0)).toBe('2026-12-15')
  })
})

describe('warrantyState', () => {
  it('covers the last day, and warns for the last 30', () => {
    expect(warrantyState('2026-12-27', '2026-12-28')).toBe('ended')
    expect(warrantyState('2026-12-28', '2026-12-28')).toBe('soon')
    expect(warrantyState('2027-01-27', '2026-12-28')).toBe('soon')
    expect(warrantyState('2027-01-28', '2026-12-28')).toBe('active')
  })
})

describe('timeLeft', () => {
  it('uses days, then months, then years', () => {
    const today = '2026-12-28'
    expect(timeLeft('2026-10-05', today)).toBe('Ended 5 Oct 2026')
    expect(timeLeft('2026-12-28', today)).toBe('Ends today')
    expect(timeLeft('2026-12-29', today)).toBe('1 day left')
    expect(timeLeft('2027-02-10', today)).toBe('44 days left')
    expect(timeLeft('2027-05-28', today)).toBe('5 months left')
    expect(timeLeft('2027-12-28', today)).toBe('1 year left')
    expect(timeLeft('2028-10-05', today)).toBe('1 year 9 months left')
  })

  it('counts days across a clock change', () => {
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31)
  })
})
