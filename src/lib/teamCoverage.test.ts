import { describe, it, expect } from 'vitest'
import { teamDefense, teamOffense } from './teamCoverage'

describe('teamDefense', () => {
  it('counts how many members are weak to each attacking type', () => {
    const rows = teamDefense([['water'], ['ground'], ['fire']])
    expect(rows).toHaveLength(18)
    const grass = rows.find((r) => r.type === 'grass')!
    // grass hits water (weak) and ground (weak), not fire (resist)
    expect(grass.weak).toBe(2)
    expect(grass.resist).toBe(1)
  })
})

describe('teamOffense', () => {
  it('flags mono-types the team can hit super-effectively via STAB', () => {
    const cov = teamOffense([['water'], ['grass']])
    expect(cov.fire).toBe(true) // water SE vs fire
    expect(cov.water).toBe(true) // grass SE vs water
    expect(cov.dragon).toBe(false) // neither water nor grass is SE vs dragon
  })
})
