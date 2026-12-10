import { describe, expect, it } from 'vitest'
import { getChartConfig } from './chartConfig'
import { getDictionary } from './i18n'

describe('getChartConfig', () => {
  it('localizes the energy axis and its curve label', () => {
    const ko = getChartConfig('charged', 'pvp', getDictionary('ko').move.energy)
    expect(ko.xLabel).toBe('에너지')
    expect(ko.curves.map((c) => c.label)).toEqual(['DPE/에너지 = 1/35'])
    const en = getChartConfig('charged', 'pvp', getDictionary('en').move.energy)
    expect(en.xLabel).toBe('Energy')
    expect(en.curves.map((c) => c.label)).toEqual(['DPE/Energy = 1/35'])
  })
  it('keeps the stat abbreviations as they are', () => {
    expect(getChartConfig('fast', 'pvp', '에너지')).toMatchObject({ xLabel: 'DPT', yLabel: 'EPT' })
    expect(getChartConfig('charged', 'pve', '에너지')).toMatchObject({ xLabel: 'DPS', yLabel: 'DPE' })
    expect(getChartConfig('charged', 'pvp', '에너지').yLabel).toBe('DPE')
  })
})
