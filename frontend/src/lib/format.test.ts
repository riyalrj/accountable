import { describe, expect, it } from 'vitest'
import { dueText, formatDate, formatDateTime, formatTime, money, moneyShort, percent, websiteHref } from './format'

describe('money', () => {
  it('shows whole dollars with the currency', () => {
    expect(money(48000)).toBe('$48,000')
    expect(money(0)).toBe('$0')
    expect(money(1234567)).toBe('$1,234,567')
  })

  it('shortens dashboard figures', () => {
    expect(moneyShort(48000)).toBe('$48K')
    expect(moneyShort(1_200_000)).toBe('$1.2M')
    expect(moneyShort(950)).toBe('$950')
    expect(moneyShort(0)).toBe('$0')
    expect(moneyShort(2500)).toBe('$2.5K')
    expect(moneyShort(1_000_000)).toBe('$1M')
  })

  it('shows probabilities as percentages', () => {
    expect(percent(50)).toBe('50%')
  })
})

describe('dates and times', () => {
  it('shows the date the API sent, not the day before, in a US timezone', () => {
    expect(formatDate('2026-11-29')).toBe('Nov 29, 2026')
    expect(formatDate('2026-01-01')).toBe('Jan 1, 2026')
  })

  it('shows times without a timezone as they are', () => {
    expect(formatTime('2026-11-29T14:30:00')).toBe('2:30 PM')
    expect(formatTime('2026-11-29T09:05:00')).toBe('9:05 AM')
    expect(formatDateTime('2026-11-29T00:15:00')).toBe('Nov 29, 2026, 12:15 AM')
  })
})

describe('dueText', () => {
  it('says how far off a follow-up is', () => {
    expect(dueText(0)).toBe('Due today')
    expect(dueText(1)).toBe('Due tomorrow')
    expect(dueText(3)).toBe('Due in 3 days')
    expect(dueText(-1)).toBe('1 day overdue')
    expect(dueText(-3)).toBe('3 days overdue')
  })
})

describe('websiteHref', () => {
  it('adds https:// when it is missing', () => {
    expect(websiteHref('halden.example.com')).toBe('https://halden.example.com')
    expect(websiteHref('https://halden.example.com')).toBe('https://halden.example.com')
    expect(websiteHref('http://halden.example.com')).toBe('http://halden.example.com')
  })
})
