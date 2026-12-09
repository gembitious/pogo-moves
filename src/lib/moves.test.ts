import { describe, expect, it } from 'vitest'
import { MOVE_REFS, chargedMoves, fastMoves, moveRefById } from './moves'

describe('move dataset', () => {
  it('has both categories, without unreleased moves', () => {
    expect(fastMoves.length).toBeGreaterThan(50)
    expect(chargedMoves.length).toBeGreaterThan(150)
    expect([...fastMoves, ...chargedMoves].filter((m) => m.unreleased)).toEqual([])
  })
  it('never reuses an id across fast and charged moves (moveRefById relies on it)', () => {
    expect(moveRefById.size).toBe(fastMoves.length + chargedMoves.length)
  })
  it('tags every move with its category', () => {
    expect(MOVE_REFS.fast.every((r) => r.category === 'fast' && moveRefById.get(r.move.id) === r)).toBe(true)
    expect(MOVE_REFS.charged.every((r) => r.category === 'charged' && moveRefById.get(r.move.id) === r)).toBe(true)
  })
})
