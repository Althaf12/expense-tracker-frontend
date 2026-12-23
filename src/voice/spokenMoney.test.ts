import { describe, expect, it } from 'vitest'
import { guessCategory, matchCategory } from './guessCategory'
import { amendEntry, parseSpokenMoney, type EntryKind } from './spokenMoney'

/** Tuesday 22 December 2026, 14:00 local */
const now = new Date(2026, 11, 22, 14, 0)
const categories = ['Food & Dining', 'Transportation', 'Shopping', 'Entertainment', 'Utilities', 'Healthcare', 'Credit Card']
const read = (said: string, kind?: EntryKind) => parseSpokenMoney(said, { now, categories, kind })
/** kind, name, amount and day of each entry */
const short = (said: string, kind?: EntryKind) => read(said, kind).map((e) => [e.kind, e.name, e.amount, e.date.slice(5)])

describe('parseSpokenMoney', () => {
  it('reads one expense', () => {
    expect(short('Spent 250 on groceries')).toEqual([['expense', 'Groceries', 250, '12-22']])
    expect(short('I spent ₹1,250 at Big Bazaar on Sunday')).toEqual([['expense', 'Big Bazaar', 1250, '12-20']])
    expect(short('bought shoes for 2000 from Bata')).toEqual([['expense', 'Shoes from Bata', 2000, '12-22']])
    expect(short('paid the electricity bill of 1450 rupees')).toEqual([['expense', 'Electricity bill', 1450, '12-22']])
    expect(short('dinner with friends cost me 1200 rupees')).toEqual([['expense', 'Dinner with friends', 1200, '12-22']])
    expect(short('petrol 500 at 9 am')).toEqual([['expense', 'Petrol', 500, '12-22']])
  })

  it('reads several in one sentence, and shares the day', () => {
    expect(short('spent 250 rupees on groceries and 100 on auto yesterday')).toEqual([
      ['expense', 'Groceries', 250, '12-21'],
      ['expense', 'Auto', 100, '12-21'],
    ])
    expect(short('groceries 250 auto 100 tea 20').map((e) => [e[1], e[2]])).toEqual([['Groceries', 250], ['Auto', 100], ['Tea', 20]])
    expect(short('paid 300 for petrol, bought milk for 60 and bought vegetables and fruits for 240').map((e) => [e[1], e[2]])).toEqual([
      ['Petrol', 300], ['Milk', 60], ['Vegetables and fruits', 240],
    ])
    expect(short('Spent 250 on groceries. Spent 100 on auto.').map((e) => e[2])).toEqual([250, 100])
  })

  it('reads amounts in words and in lakhs', () => {
    const amount = (said: string) => read(said).map((e) => e.amount)
    expect(amount('an expense of two hundred and fifty rupees for petrol')).toEqual([250])
    expect(amount('one fifty for tea and snacks')).toEqual([150])
    expect(amount('spent 1.5 lakh on a laptop')).toEqual([150000])
    expect(amount('spent 2k on clothes')).toEqual([2000])
    expect(amount('received salary of 1 lakh 20 thousand')).toEqual([120000])
    expect(amount('spent 200 rupees 50 paise on stationery')).toEqual([200.5])
  })

  it('does not take counts, days or times for money', () => {
    expect(short('bought 3 shirts for two thousand five hundred')).toEqual([['expense', '3 shirts', 2500, '12-22']])
    expect(short('bought 12 eggs and bread for 84')).toEqual([['expense', '12 eggs and bread', 84, '12-22']])
    expect(short('Paid rent 15000 on the 1st')).toEqual([['expense', 'Rent', 15000, '12-01']])
    expect(short('bought medicine for 350 three days ago')).toEqual([['expense', 'Medicine', 350, '12-19']])
    expect(short('spent 100 on 21/12/2026 for parking')).toEqual([['expense', 'Parking', 100, '12-21']])
  })

  it('takes a day as the last one, not the next', () => {
    expect(read('Lunch 180 on Friday')[0].date).toBe('2026-12-18')
    expect(read('Gift 1200 on 5th November')[0].date).toBe('2026-11-05')
    expect(read('Lunch 180 on the 28th')[0].date).toBe('2026-11-28')
    expect(read('Uber 230 day before yesterday')[0].date).toBe('2026-12-20')
  })

  it('tells income from expenses', () => {
    expect(short('got my salary 80,000 today')).toEqual([['income', 'Salary', 80000, '12-22']])
    expect(short('salary of 80000 credited yesterday')).toEqual([['income', 'Salary', 80000, '12-21']])
    expect(short('Ravi paid me 500')).toEqual([['income', 'Ravi', 500, '12-22']])
    expect(short('got a refund of 499 from Amazon')).toEqual([['income', 'Refund from Amazon', 499, '12-22']])
    expect(short('add an income of fifty thousand from freelancing on 15th December')).toEqual([['income', 'Freelancing', 50000, '12-15']])
    expect(short('got groceries for 300')[0][0]).toBe('expense')
    expect(short('paid 2000 income tax')).toEqual([['expense', 'Income tax', 2000, '12-22']])
    expect(short('rent from tenant 20000', 'income')[0].slice(0, 3)).toEqual(['income', 'Rent from tenant', 20000])
  })

  it('takes the category when one is named', () => {
    expect(read('add an expense of 250 for petrol under transport category')[0]).toMatchObject({ name: 'Petrol', category: 'Transportation' })
    expect(read('add expense lunch 180 category food')[0]).toMatchObject({ name: 'Lunch', category: 'Food & Dining' })
    expect(read('coffee 120 under food and dining and cab 340 under transportation').map((e) => [e.name, e.category])).toEqual([
      ['Coffee', 'Food & Dining'], ['Cab', 'Transportation'],
    ])
    expect(read('paid 1000 school fees category kids')[0]).toMatchObject({ category: null, unknownCategory: 'Kids' })
  })

  it('leaves out what was not said', () => {
    expect(read('spent on groceries')[0]).toMatchObject({ name: 'Groceries', amount: null })
    expect(read('spent 400')[0]).toMatchObject({ name: '', amount: 400 })
    expect(read('   ')).toEqual([])
  })
})

describe('amendEntry', () => {
  const context = { now, categories }
  const [entry] = read('spent on groceries')

  it('takes the answer to a question', () => {
    expect(amendEntry(entry, 'two hundred and fifty', 'amount', context)).toMatchObject({ name: 'Groceries', amount: 250 })
    expect(amendEntry(entry, 'five', 'amount', context)).toMatchObject({ amount: 5 })
    const [unnamed] = read('spent 400')
    expect(amendEntry(unnamed, 'dinner', 'name', context)).toMatchObject({ name: 'Dinner', amount: 400 })
    expect(amendEntry(entry, 'food', 'category', context)).toMatchObject({ category: 'Food & Dining' })
    expect(amendEntry(entry, 'pets', 'category', context)).toMatchObject({ category: null, unknownCategory: 'Pets' })
  })

  it('takes a change, and leaves a new entry to be added', () => {
    const [full] = read('lunch 180')
    expect(amendEntry(full, 'make it 200', null, context)).toMatchObject({ name: 'Lunch', amount: 200, date: '2026-12-22' })
    expect(amendEntry(full, 'it was yesterday', null, context)).toMatchObject({ amount: 180, date: '2026-12-21' })
    expect(amendEntry(full, 'change the category to shopping', null, context)).toMatchObject({ name: 'Lunch', category: 'Shopping' })
    expect(amendEntry(full, 'spent 100 on auto', null, context)).toBeNull()
  })
})

describe('guessCategory', () => {
  it('knows everyday words, and the user\'s own names', () => {
    expect(guessCategory('Petrol', categories)).toBe('Transportation')
    expect(guessCategory('Milk', ['Groceries', 'Eating out'])).toBe('Groceries')
    expect(guessCategory('Lunch', ['Groceries', 'Eating out'])).toBe('Eating out')
    expect(guessCategory('Something odd', categories)).toBeNull()
  })

  it('follows what the user did before', () => {
    expect(guessCategory('Milk', categories, [{ name: 'milk', category: 'Shopping' }])).toBe('Shopping')
  })

  it('matches a category said loosely', () => {
    expect(matchCategory('health', categories)).toBe('Healthcare')
    expect(matchCategory('transport', categories)).toBe('Transportation')
    expect(matchCategory('kids', categories)).toBeNull()
  })
})
