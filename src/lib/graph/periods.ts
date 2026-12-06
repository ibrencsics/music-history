import type { Period } from './types';

/** Year used as the open end of ongoing periods. */
export const CURRENT_YEAR = 2026;

export const periodEnd = (period: Period) => period.end ?? CURRENT_YEAR;

export const isOngoing = (period: Period) => period.end === undefined;

export const overlaps = (period: Period, from: number, to: number) =>
  period.start <= to && periodEnd(period) >= from;

export const decadeOf = (year: number) => Math.floor(year / 10) * 10;

/** Every decade a set of periods touches, ascending. */
export function decadesOf(periods: Period[]): number[] {
  const decades = new Set<number>();
  for (const period of periods) {
    for (let decade = decadeOf(period.start); decade <= decadeOf(periodEnd(period)); decade += 10) {
      decades.add(decade);
    }
  }
  return [...decades].sort((a, b) => a - b);
}

export const formatPeriod = (period: Period) =>
  period.end === undefined
    ? `${period.start}–present`
    : period.end === period.start
      ? `${period.start}`
      : `${period.start}–${period.end}`;

export const formatPeriods = (periods: Period[]) => periods.map(formatPeriod).join(', ');

/** Earliest start across periods. */
export const firstYear = (periods: Period[]) => Math.min(...periods.map((p) => p.start));
