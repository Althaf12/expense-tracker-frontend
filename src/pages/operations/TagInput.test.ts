import { describe, expect, it } from 'vitest'
import { addTag, MAX_TAGS } from './TagInput'

describe('addTag', () => {
  it('trims, collapses spaces and ignores repeats in another case', () => {
    expect(addTag([], '  Goa   trip ')).toEqual(['Goa trip'])
    expect(addTag(['Goa trip'], 'goa TRIP')).toEqual(['Goa trip'])
  })

  it('refuses empty, too long and the eleventh tag', () => {
    expect(addTag([], '   ')).toEqual([])
    expect(addTag([], 'x'.repeat(31))).toEqual([])
    const ten = Array.from({ length: MAX_TAGS }, (_, i) => `t${i}`)
    expect(addTag(ten, 'one more')).toBe(ten)
  })
})
