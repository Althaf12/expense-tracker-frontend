import { describe, expect, it } from 'vitest'
import { fitWithin, shouldCompress } from './image'

describe('fitWithin', () => {
  it('shrinks the long side to the limit and keeps the shape', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
  })

  it('leaves small images alone', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  })

  it('rounds to whole pixels', () => {
    expect(fitWithin(3333, 1000, 1600)).toEqual({ width: 1600, height: 480 })
  })
})

describe('shouldCompress', () => {
  it('compresses photos but not PDFs', () => {
    expect(shouldCompress('image/jpeg')).toBe(true)
    expect(shouldCompress('image/png')).toBe(true)
    expect(shouldCompress('image/heic')).toBe(true)
    expect(shouldCompress('application/pdf')).toBe(false)
    expect(shouldCompress('')).toBe(false)
  })
})
