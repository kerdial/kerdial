import { useMemo, useState, type MouseEvent } from "react";
import { parseDecimalString, toDecimalString, type Decimal } from "@kerdial/core-decimal";
import { PERFORMANCE_COPY } from "../lib/copy/performance.js";
import { fill } from "../lib/copy/fill.js";
import { tryFormatAmount } from "../lib/figure-format.js";
import type { DrawdownSeries } from "../lib/performance-story.js";

/**
 * `DrawdownChart.tsx` — the Performance screen's third question: day by day,
 * how far the portfolio sat below its last high, external flows taken out
 * (`performance-story.ts`'s index, so a withdrawal is not read as a fall).
 *
 * Hand-rolled inline SVG like the screen's two other plots, and for the same
 * reasons (`InvestedCapitalChart.tsx`): one filled area hanging from a zero
 * line needs no library, and every stated figure stays `Decimal`-derived —
 * the geometry is computed in `Decimal` and crosses into the DOM as strings.
 *
 * The plot stretches with the card (`preserveAspectRatio="none"`), so nothing
 * that must keep its shape is drawn inside it: the lowest point's dot and its
 * label are HTML, placed in `%` over the plot.
 *
 * ## Accessibility
 *
 * One accessible name on the `<svg>`, axes `aria-hidden`, a live detail line
 * for the hovered (by default the last) date, and the deepest fall written
 * out as a sentence — from when to when, and whether the high was regained.
 * A day-by-day table would run to hundreds of rows and say nothing the
 * sentence and the value table above do not.
 */

const PLOT_WIDTH = 1000;
const PLOT_HEIGHT = 160;
const MAX_X_LABELS = 5;
/** The share of the deepest fall left free under it, so the line never sits on the plot's floor. */
const FLOOR_PAD = parseDecimalString("1.08");
/** A series that never fell still needs a scale to hang its flat line from. */
const FLAT_FLOOR = parseDecimalString("-0.01");
const HUNDRED = parseDecimalString("100");

function pctText(pct: Decimal): string {
  return tryFormatAmount("percentage", toDecimalString(pct), 0) ?? "";
}

interface DrawdownGeometry {
  readonly line: string;
  readonly area: string;
  readonly xs: readonly string[];
  readonly ticks: readonly { readonly y: string; readonly topPct: string; readonly text: string }[];
  readonly xLabelIndices: readonly number[];
  /** The deepest point, in `%` of the plot box; `undefined` when the series never fell. */
  readonly trough:
    { readonly leftPct: string; readonly topPct: string; readonly flip: boolean } | undefined;
}

function buildDrawdownGeometry(series: DrawdownSeries): DrawdownGeometry {
  const { points, max } = series;
  const width = parseDecimalString(String(PLOT_WIDTH));
  const height = parseDecimalString(String(PLOT_HEIGHT));
  const floor = max === undefined ? FLAT_FLOOR : max.pct.mul(FLOOR_PAD);

  const count = points.length;
  const xOf = (index: number): Decimal =>
    count <= 1
      ? width.div(2)
      : width
          .mul(index)
          .div(count - 1)
          .toDecimalPlaces(2);
  const yOf = (pct: Decimal): Decimal => pct.div(floor).mul(height).toDecimalPlaces(2);

  const xs = points.map((_, index) => toDecimalString(xOf(index)));
  const pairs = points.map(
    (point, index) => `${xs[index] ?? "0"},${toDecimalString(yOf(point.pct))}`,
  );
  const line = pairs.join(" ");
  const area =
    count === 0 ? "" : `${xs[0] ?? "0"},0 ${line} ${xs[count - 1] ?? String(PLOT_WIDTH)},0`;

  const tickValues =
    max === undefined
      ? [parseDecimalString("0")]
      : [parseDecimalString("0"), max.pct.div(2), max.pct];
  const ticks = tickValues.map((value) => {
    const y = yOf(value);
    return {
      y: toDecimalString(y),
      topPct: toDecimalString(y.div(height).mul(HUNDRED).toDecimalPlaces(2)),
      text: pctText(value),
    };
  });

  const labelCount = Math.min(MAX_X_LABELS, count);
  const xLabelIndices =
    labelCount <= 1
      ? count === 0
        ? []
        : [0]
      : Array.from({ length: labelCount }, (_, j) =>
          Math.round((j * (count - 1)) / (labelCount - 1)),
        );

  let trough: DrawdownGeometry["trough"];
  if (max !== undefined) {
    const index = points.findIndex((point) => point.date === max.troughDate);
    if (index >= 0) {
      const left = xOf(index).div(width).mul(HUNDRED).toDecimalPlaces(2);
      trough = {
        leftPct: toDecimalString(left),
        topPct: toDecimalString(yOf(max.pct).div(height).mul(HUNDRED).toDecimalPlaces(2)),
        flip: left.gt(45),
      };
    }
  }

  return { line, area, xs, ticks, xLabelIndices, trough };
}

/** The index under the pointer, from its horizontal position across the plot. */
function indexAt(event: MouseEvent<SVGSVGElement>, count: number): number | undefined {
  if (count === 0) return undefined;
  const rect = event.currentTarget.getBoundingClientRect();
  if (rect.width <= 0) return undefined;
  const fraction = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  return Math.round(fraction * (count - 1));
}

export interface DrawdownChartProps {
  readonly series: DrawdownSeries;
}

export function DrawdownChart({ series }: DrawdownChartProps) {
  const geometry = useMemo(() => buildDrawdownGeometry(series), [series]);
  const [hovered, setHovered] = useState<number | undefined>(undefined);

  const { points, max } = series;
  const activeIndex = hovered ?? points.length - 1;
  const active = points[activeIndex];
  const activeX = geometry.xs[activeIndex];

  return (
    <div data-testid="drawdown-chart">
      <h3 className="perf-chart-caption">{PERFORMANCE_COPY.drawdownChartTitle}</h3>

      <div className="perf-inv-body perf-dd-body">
        <div className="perf-dd-yaxis" aria-hidden="true">
          {geometry.ticks.map((tick) => (
            <span key={tick.y} className="perf-inv-tick" style={{ top: `${tick.topPct}%` }}>
              {tick.text}
            </span>
          ))}
        </div>

        <div className="perf-inv-canvas">
          <div className="perf-dd-frame">
            <svg
              role="img"
              aria-label={fill(PERFORMANCE_COPY.drawdownChartLabel, {
                count: String(points.length),
              })}
              data-testid="drawdown-svg"
              viewBox={`0 0 ${String(PLOT_WIDTH)} ${String(PLOT_HEIGHT)}`}
              preserveAspectRatio="none"
              className="perf-dd-plot"
              onMouseMove={(event) => setHovered(indexAt(event, points.length))}
              onMouseLeave={() => setHovered(undefined)}
            >
              {geometry.ticks.map((tick) => (
                <line
                  key={tick.y}
                  x1="0"
                  x2={PLOT_WIDTH}
                  y1={tick.y}
                  y2={tick.y}
                  stroke="var(--border-subtle)"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <polygon points={geometry.area} className="perf-dd-area" />
              <polyline
                data-testid="drawdown-line"
                points={geometry.line}
                fill="none"
                stroke="var(--loss-500)"
                strokeWidth={1.5}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              {activeX !== undefined && (
                <line
                  data-testid="drawdown-marker"
                  x1={activeX}
                  x2={activeX}
                  y1="0"
                  y2={PLOT_HEIGHT}
                  stroke="var(--border-default)"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>

            {geometry.trough !== undefined && max !== undefined && (
              <span
                className="perf-dd-trough"
                data-flip={geometry.trough.flip ? "true" : undefined}
                data-testid="drawdown-trough"
                aria-hidden="true"
                style={{ left: `${geometry.trough.leftPct}%`, top: `${geometry.trough.topPct}%` }}
              >
                <span className="perf-dd-trough-dot" />
                <span className="perf-dd-trough-label k-num">
                  {pctText(max.pct)} · {max.troughDate}
                </span>
              </span>
            )}
          </div>

          <div className="perf-inv-xaxis" aria-hidden="true">
            {geometry.xLabelIndices.map((index) => (
              <span key={index} className="perf-inv-xlabel">
                {points[index]?.date ?? ""}
              </span>
            ))}
          </div>
        </div>
      </div>

      {active !== undefined && (
        <p className="perf-inv-detail" data-testid="drawdown-detail" aria-live="polite">
          <strong className="k-num">
            {fill(PERFORMANCE_COPY.investedAsOf, { date: active.date })}
          </strong>
          {" : "}
          {active.pct.isZero() ? (
            PERFORMANCE_COPY.drawdownAtHigh
          ) : (
            <>
              <span className="k-num">{pctText(active.pct)}</span>{" "}
              {PERFORMANCE_COPY.drawdownBelowHigh}
            </>
          )}
          .
        </p>
      )}

      {max !== undefined && (
        <p className="perf-note" data-testid="drawdown-episode">
          {fill(PERFORMANCE_COPY.drawdownEpisode, { peak: max.peakDate, trough: max.troughDate })}
          {max.recoveryDate === undefined
            ? PERFORMANCE_COPY.drawdownNotRecovered
            : fill(PERFORMANCE_COPY.drawdownRecovered, { date: max.recoveryDate })}
        </p>
      )}
    </div>
  );
}
