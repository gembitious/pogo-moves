import { describe, expect, it } from 'vitest'
import { pageOf } from './pages'

describe('pageOf', () => {
  it('matches a page with or without the trailing slash', () => {
    expect(pageOf('/ko/fast')).toBe('fast')
    expect(pageOf('/ko/fast/')).toBe('fast') // how the built site serves it
    expect(pageOf('/en/pokemon/')).toBe('pokemon')
  })
  it('treats the locale index as the charged chart', () => {
    expect(pageOf('/ko')).toBe('charged')
    expect(pageOf('/en/')).toBe('charged')
  })
})
