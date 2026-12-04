import { parseDecimalString, toDecimalString, type Decimal } from "@kerdial/core-decimal";
import { toValuePointSeries, type ValuePoint } from "./chart-series.js";
import type { PeriodReturn } from "./period-returns.js";

/**
 * `performance-story.ts` — the three figures the Performance screen leads
 * with that the wire does not carry: how much was gained over the period, how
 * regular the months were, and how deep the falls went.
 *
 * All three are read off the one value series the screen already fetches
 * (`value` and `netContributions`, both start-of-day pre-flow), so the screen
 * issues no extra request for them.
 *
 * ## The flow-neutral index
 *
 * A deposit raises the portfolio's value without being a gain, so a fall or a
 * monthly return measured on the raw value would count money moving in or out
 * as performance. {@link buildReturnIndex} chains the day-to-day change with
 * each day's external flow taken out — `(V_d − flow_d) / V_{d−1}` — which is
 * the same sub-period split the server's time-weighted return makes, drawn
 * from the same flows. The periodic bars and the drawdown both read this
 * index, never the raw value.
 *
 * **Decimal throughout**, like `period-returns.ts`: the index crosses back
 * into a `ValuePoint` through `chart-series.ts`'s one sanctioned conversion.
 */

const ZERO = parseDecimalString("0");
const ONE = parseDecimalString("1");
/** Enough places that a chained year of daily ratios still rounds to the displayed 2 dp. */
const INDEX_DP = 12;

function tryParse(amount: string | undefined): Decimal | undefined {
  if (amount === undefined) return undefined;
  try {
    return parseDecimalString(amount);
  } catch {
    return undefined;
  }
}

/**
 * The value series with external flows taken out, as an index starting at 1
 * on the first date the portfolio is worth something. Dates before that
 * (the modelled zero) are left out: there is nothing to chain from.
 *
 * A day whose change cannot be computed — no positive value the day before,
 * or no readable contribution on either side — carries the index flat rather
 * than booking the flow as a gain.
 */
export function buildReturnIndex(
  value: readonly ValuePoint[],
  contributions: readonly ValuePoint[],
): readonly ValuePoint[] {
  const contributionByDate = new Map(contributions.map((point) => [point.date, point.amount]));

  const out: { date: string; value: string }[] = [];
  let index = ONE;
  let previousValue: Decimal | undefined;
  let previousContribution: Decimal | undefined;
  for (const point of value) {
    const current = tryParse(point.amount);
    if (current === undefined) continue;
    const contribution = tryParse(contributionByDate.get(point.date));

    if (previousValue === undefined) {
      if (current.lte(0)) continue;
    } else if (
      previousValue.gt(0) &&
      contribution !== undefined &&
      previousContribution !== undefined
    ) {
      const flow = contribution.minus(previousContribution);
      index = index.mul(current.minus(flow)).div(previousValue);
    }

    out.push({ date: point.date, value: toDecimalString(index.toDecimalPlaces(INDEX_DP)) });
    previousValue = current;
    previousContribution = contribution;
  }
  return toValuePointSeries(out).points;
}

/** Start value + net flows + gain = end value, over the series' first and last dates. */
export interface PeriodBridge {
  readonly startDate: string;
  readonly endDate: string;
  readonly startValue: string;
  readonly endValue: string;
  /** Deposits less withdrawals between the two dates; negative when more left than came in. */
  readonly netFlows: string;
  /** What the money did once inside: `endValue − startValue − netFlows`. */
  readonly gain: string;
}

/**
 * `undefined` when the series has fewer than two points, or when the
 * contribution on either end is unreadable — a gain computed without knowing
 * the flows would be a guess.
 */
export function computePeriodBridge(
  value: readonly ValuePoint[],
  contributions: readonly ValuePoint[],
): PeriodBridge | undefined {
  const first = value[0];
  const last = value[value.length - 1];
  if (first === undefined || last === undefined || first === last) return undefined;

  const contributionByDate = new Map(contributions.map((point) => [point.date, point.amount]));
  const startValue = tryParse(first.amount);
  const endValue = tryParse(last.amount);
  const startContribution = tryParse(contributionByDate.get(first.date));
  const endContribution = tryParse(contributionByDate.get(last.date));
  if (
    startValue === undefined ||
    endValue === undefined ||
    startContribution === undefined ||
    endContribution === undefined
  ) {
    return undefined;
  }

  const netFlows = endContribution.minus(startContribution);
  return {
    startDate: first.date,
    endDate: last.date,
    startValue: toDecimalString(startValue),
    endValue: toDecimalString(endValue),
    netFlows: toDecimalString(netFlows),
    gain: toDecimalString(endValue.minus(startValue).minus(netFlows)),
  };
}

export interface DrawdownPoint {
  readonly date: string;
  /** Distance below the highest index seen so far, as a ratio: `0` at a high, negative below it. */
  readonly pct: Decimal;
}

export interface DrawdownEpisode {
  /** The deepest distance below the high, negative. */
  readonly pct: Decimal;
  readonly peakDate: string;
  readonly troughDate: string;
  /** The first date the index was back at its earlier high; `undefined` while still below it. */
  readonly recoveryDate: string | undefined;
}

export interface DrawdownSeries {
  readonly points: readonly DrawdownPoint[];
  /** `undefined` when the index never fell below a previous high. */
  readonly max: DrawdownEpisode | undefined;
}

/** Day by day, how far the flow-neutral index sits below its highest point so far. */
export function computeDrawdown(index: readonly ValuePoint[]): DrawdownSeries {
  const points: DrawdownPoint[] = [];
  let peak: Decimal | undefined;
  let peakDate = "";
  let max: { pct: Decimal; peak: Decimal; peakDate: string; troughDate: string } | undefined;
  let recoveryDate: string | undefined;

  for (const point of index) {
    const level = tryParse(point.amount);
    if (level === undefined || level.lte(0)) continue;
    if (peak === undefined || level.gte(peak)) {
      peak = level;
      peakDate = point.date;
    }
    const pct = level.div(peak).minus(1);
    points.push({ date: point.date, pct });

    if (pct.lt(0) && (max === undefined || pct.lt(max.pct))) {
      max = { pct, peak, peakDate, troughDate: point.date };
      recoveryDate = undefined;
    } else if (max !== undefined && recoveryDate === undefined && level.gte(max.peak)) {
      recoveryDate = point.date;
    }
  }

  return {
    points,
    max:
      max === undefined
        ? undefined
        : { pct: max.pct, peakDate: max.peakDate, troughDate: max.troughDate, recoveryDate },
  };
}

export interface MonthSummary {
  /** Months with a computable return. */
  readonly total: number;
  /** Of those, the months that ended above where they started. */
  readonly positive: number;
  readonly best: PeriodReturn;
  readonly worst: PeriodReturn;
}

/** `undefined` when no month of the range has a computable return. */
export function summariseMonths(returns: readonly PeriodReturn[]): MonthSummary | undefined {
  let total = 0;
  let positive = 0;
  let best: PeriodReturn | undefined;
  let worst: PeriodReturn | undefined;
  for (const entry of returns) {
    if (entry.pct === undefined) continue;
    total += 1;
    if (entry.pct.gt(ZERO)) positive += 1;
    if (best?.pct === undefined || entry.pct.gt(best.pct)) best = entry;
    if (worst?.pct === undefined || entry.pct.lt(worst.pct)) worst = entry;
  }
  if (best === undefined || worst === undefined) return undefined;
  return { total, positive, best, worst };
}
