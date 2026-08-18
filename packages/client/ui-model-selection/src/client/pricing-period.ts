import { useEffect, useState } from 'react'

/** DeepSeek API tariff period derived from the provider's published UTC schedule. */
export type DeepSeekPricingPeriod = 'peak' | 'offPeak'

const PEAK_START_ONE = 60
const PEAK_END_ONE = 240
const PEAK_START_TWO = 360
const PEAK_END_TWO = 600
const PRICING_BOUNDARIES = [PEAK_START_ONE, PEAK_END_ONE, PEAK_START_TWO, PEAK_END_TWO] as const

/**
 * Resolve the DeepSeek API tariff period at an instant.
 * @param now - instant whose UTC clock time selects the published tariff window.
 * @returns `peak` during 01:00–04:00 or 06:00–10:00 UTC; `offPeak` otherwise.
 */
export function deepSeekPricingPeriodAt(now: Date): DeepSeekPricingPeriod {
  const minute = now.getUTCHours() * 60 + now.getUTCMinutes()
  return (minute >= PEAK_START_ONE && minute < PEAK_END_ONE)
    || (minute >= PEAK_START_TWO && minute < PEAK_END_TWO)
    ? 'peak'
    : 'offPeak'
}

/**
 * Find the delay until the published tariff period can next change.
 * @param now - current instant.
 * @returns positive milliseconds to the next UTC tariff boundary.
 */
export function millisecondsToNextDeepSeekPricingBoundary(now: Date): number {
  const dayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const next = PRICING_BOUNDARIES
    .map(minute => dayStart + minute * 60_000)
    .find(boundary => boundary > now.getTime())
    ?? dayStart + (24 * 60 + PEAK_START_ONE) * 60_000
  return next - now.getTime()
}

/**
 * Keep the rendered tariff period synchronized with its next UTC boundary.
 * @returns The current DeepSeek API tariff period.
 */
export function useDeepSeekPricingPeriod(): DeepSeekPricingPeriod {
  const [period, setPeriod] = useState<DeepSeekPricingPeriod>(() => deepSeekPricingPeriodAt(new Date()))

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const refresh = (): void => {
      const now = new Date()
      setPeriod(deepSeekPricingPeriodAt(now))
      timer = setTimeout(refresh, millisecondsToNextDeepSeekPricingBoundary(now) + 25)
    }
    refresh()
    return () => { clearTimeout(timer) }
  }, [])

  return period
}
