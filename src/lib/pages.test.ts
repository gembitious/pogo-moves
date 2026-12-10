import { describe, expect, it } from 'vitest'
import { NAV, PAGES, navOf, pageOf } from './pages'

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

describe('navOf', () => {
  it('maps both move charts to the one chart item', () => {
    expect(navOf('/ko')).toBe('charts')
    expect(navOf('/ko/')).toBe('charts')
    expect(navOf('/ko/fast')).toBe('charts')
    expect(navOf('/en/fast/')).toBe('charts')
  })
  it('maps every other page to its own item', () => {
    expect(navOf('/ko/move')).toBe('move')
    expect(navOf('/en/pokemon/')).toBe('pokemon')
    expect(navOf('/ko/team')).toBe('team')
    expect(navOf('/ko/type/')).toBe('type')
  })
  it('covers every page exactly once', () => {
    const covered = NAV.flatMap((n) => n.pages as readonly string[])
    expect([...covered].sort()).toEqual(PAGES.map((p) => p.key).sort())
  })
  it('links each item to one of the pages it stands for', () => {
    for (const n of NAV) expect(n.pages.map((k) => PAGES.find((p) => p.key === k)!.path)).toContain(n.path)
  })
})
