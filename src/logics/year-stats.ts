// The year record's figures, worked out from GitHub's contribution calendar and the public repositories committed to
// this year (read by api/year.ts, counts only). After Yu's portfolio (yu-portfolio lib/year-stats.ts). Pure, so
// _tests/year-stats.test.ts runs it as is

export interface YearInput {
  year: number
  /** the day GitHub's calendar was read; its days run in UTC */
  asOf: string
  /** contributions per day, January 1 first, the whole year */
  daily: number[]
  /** public repositories with commits this year, never their names */
  repos: { commits: number, stars: number, language: string | null }[]
}

export interface YearStats {
  year: number
  asOf: string
  /** every contribution on the calendar, private ones included */
  contributions: number
  daily: number[]
  streak: { days: number, start: string, end: string }
  /** January first */
  monthly: number[]
  /** Monday first */
  weekday: number[]
  bestMonth: number
  bestWeekday: number
  /** the busiest single day */
  bestDay: { date: string, count: number }
  activeDays: number
  daysSoFar: number
  stars: number
  starRepos: number
  /** top five, each repository's main language weighed by its commits */
  languages: { name: string, percent: number }[]
}

export interface Week {
  /** the week's first and last day inside the year, YYYY-MM-DD */
  from: string
  to: string
  total: number
  /** Monday first; null outside the year or after asOf */
  days: (number | null)[]
}

const DAY = 86_400_000
function indexOfMax(values: number[]) {
  return values.reduce((best, v, i) => (v > values[best]
    ? i
    : best), 0)
}
const dateOf = (year: number, day: number) => new Date(Date.UTC(year, 0, 1) + day * DAY).toISOString().slice(0, 10)
/** Monday 0 … Sunday 6 */
const weekdayOf = (year: number, day: number) => (new Date(Date.UTC(year, 0, 1) + day * DAY).getUTCDay() + 6) % 7

export function summarizeYear({ year, asOf, daily, repos }: YearInput): YearStats {
  const monthly = Array.from<number>({ length: 12 }).fill(0)
  const weekday = Array.from<number>({ length: 7 }).fill(0)
  const streak = { days: 0, start: '', end: '' }
  let run = 0
  let best = 0
  daily.forEach((n, i) => {
    monthly[Number(dateOf(year, i).slice(5, 7)) - 1] += n
    weekday[weekdayOf(year, i)] += n
    run = n > 0
      ? run + 1
      : 0
    if (run > streak.days) {
      Object.assign(streak, {
        days: run,
        start: dateOf(year, i - run + 1),
        end: dateOf(year, i),
      })
    }
    if (n > daily[best])
      best = i
  })
  const byLanguage = new Map<string, number>()
  for (const r of repos) {
    if (r.language)
      byLanguage.set(r.language, (byLanguage.get(r.language) ?? 0) + r.commits)
  }
  const languageTotal = [
    ...byLanguage.values(),
  ].reduce((sum, n) => sum + n, 0)
  return {
    year,
    asOf,
    contributions: daily.reduce((sum, n) => sum + n, 0),
    daily,
    streak,
    monthly,
    weekday,
    bestMonth: indexOfMax(monthly),
    bestWeekday: indexOfMax(weekday),
    bestDay: {
      date: dateOf(year, best),
      count: daily[best] ?? 0,
    },
    activeDays: daily.filter(n => n > 0).length,
    daysSoFar: Math.min(daily.length, Math.round((Date.parse(asOf) - Date.UTC(year, 0, 1)) / DAY) + 1),
    stars: repos.reduce((sum, r) => sum + r.stars, 0),
    starRepos: repos.length,
    languages: [...byLanguage]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, commits]) => ({
        name,
        percent: Math.round((commits / languageTotal) * 100),
      })),
  }
}

/** The calendar as weeks, Monday first: the first is the week January 1 falls in, the last the week asOf falls in */
export function weeksOf(s: YearStats): Week[] {
  const lead = weekdayOf(s.year, 0)
  const count = Math.floor((s.daysSoFar - 1 + lead) / 7) + 1
  return Array.from({ length: count }, (_, w) => {
    const first = Math.max(0, w * 7 - lead)
    const last = Math.min(s.daysSoFar - 1, w * 7 - lead + 6)
    const days = Array.from({ length: 7 }, (_, d) => {
      const i = w * 7 - lead + d
      return i >= 0 && i < s.daysSoFar
        ? s.daily[i]
        : null
    })
    return {
      from: dateOf(s.year, first),
      to: dateOf(s.year, last),
      total: days.reduce<number>((a, n) => a + (n ?? 0), 0),
      days,
    }
  })
}

/** Which week a date falls in, counted as weeksOf counts */
export function weekIndex(s: YearStats, date: string) {
  const day = Math.round((Date.parse(date) - Date.UTC(s.year, 0, 1)) / DAY)
  return Math.floor((day + weekdayOf(s.year, 0)) / 7)
}

/** Shade 0–4 of a day: zero, then the quartiles of the days with any contribution */
export function shades(daily: number[]) {
  const active = daily.filter(n => n > 0).sort((a, b) => a - b)
  const [q1, q2, q3] = [0.25, 0.5, 0.75].map(p => active[Math.floor(p * (active.length - 1))] ?? 0)
  return (n: number) => n === 0
    ? 0
    : n <= q1
      ? 1
      : n <= q2
        ? 2
        : n <= q3
          ? 3
          : 4
}

export const MONTHS = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
]
export const WEEKDAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
]

/** Two 44-character lines in the style of a passport's machine-readable zone, spelling out the year's figures */
export function mrz(s: YearStats) {
  const line = (text: string) => text.toUpperCase().replace(/[^A-Z0-9<]/g, '<').padEnd(44, '<').slice(0, 44)
  return [
    line(`P<GH<PSEUDOYU<<PATTERN<OF<LIFE<${s.year}`),
    line([
      `${s.contributions}C`,
      `${s.streak.days}S`,
      `M${s.bestMonth + 1}`,
      `D${s.bestWeekday + 1}`,
      `${s.stars}ST`,
      ...s.languages.slice(0, 2).map(l => `${l.name.slice(0, 2)}${l.percent}`),
    ].join('<')),
  ]
}

/** What each field of the zone says, for reading it back: field as printed, then its meaning */
export function mrzFields(s: YearStats): [string, string][] {
  const n = (v: number) => v.toLocaleString('en-US')
  return [
    ['P', 'DOCUMENT TYPE · PATTERN OF LIFE'],
    ['GH', 'SOURCE · GITHUB'],
    ['PSEUDOYU', 'ADMIN'],
    ['PATTERN', 'DOCUMENT · PATTERN OF LIFE'],
    ['OF', 'DOCUMENT · PATTERN OF LIFE'],
    ['LIFE', 'DOCUMENT · PATTERN OF LIFE'],
    [
      String(s.year),
      `PERIOD · JANUARY 1 TO ${s.asOf.slice(5)}`,
    ],
    [`${s.contributions}C`, `EVENTS OBSERVED · ${n(s.contributions)}`],
    [`${s.streak.days}S`, `UNBROKEN OBSERVATION · ${s.streak.days} DAYS`],
    [`M${s.bestMonth + 1}`, `PEAK MONTH · ${MONTHS[s.bestMonth]}`],
    [`D${s.bestWeekday + 1}`, `PREDICTED ACTIVE · ${WEEKDAYS[s.bestWeekday]}`],
    [`${s.stars}ST`, `STARS · ${n(s.stars)}`],
    ...s.languages.slice(0, 2).map(l => [`${l.name.slice(0, 2).toUpperCase()}${l.percent}`, `LANGUAGE · ${l.name.toUpperCase()} ${l.percent}%`] as [string, string]),
  ]
}

/** The Machine's one line on a week of the trace: noun phrases, no articles, an anomaly only where one stands out */
export function remark(s: YearStats, weeks: Week[], w: number) {
  const week = weeks[w]
  const full = weeks.filter(x => x.days.every(n => n !== null)).map(x => x.total).sort((a, b) => a - b)
  const median = full[Math.floor(full.length / 2)] || 1
  const peak = Math.max(...weeks.map(x => x.total))
  if (week.from <= s.bestDay.date && s.bestDay.date <= week.to)
    return `ANOMALY: ${s.bestDay.count.toLocaleString('en-US')} ON ${s.bestDay.date.slice(5)}.`
  if (week.total === peak)
    return `ANOMALY: ${week.total.toLocaleString('en-US')} IN ONE WEEK. PEAK.`
  if (w === weeks.length - 1)
    return 'CURRENT WEEK. STILL WATCHING.'
  if (week.from <= s.streak.start && s.streak.start <= week.to)
    return 'UNBROKEN OBSERVATION BEGINS.'
  if (week.from <= s.streak.end && s.streak.end <= week.to)
    return `OBSERVATION ENDS. ${s.streak.days} DAYS.`
  if (week.total === 0)
    return 'NO ACTIVITY. ADMIN OFFLINE.'
  const x = week.total / median
  if (x >= 2)
    return `ANOMALY: ${week.total.toLocaleString('en-US')} IN ONE WEEK.`
  if (x <= 0.35)
    return 'BELOW BASELINE.'
  return 'WITHIN NORMAL PARAMETERS.'
}
