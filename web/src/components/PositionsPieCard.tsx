import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Decimal } from "@kerdial/core-decimal";
import type { HoldingResponse, HoldingsResponse } from "../lib/api-client.js";
import {
  formatUnitsAsPercentage,
  type AllocationResult,
  type AllocationRowResult,
} from "../lib/allocation.js";
import { assetClassColor, assetClassLabel, assetClassRank } from "../lib/asset-class.js";
import { CASH_ROW_ID, cashBlockOf, cashFigure } from "../lib/cash-position.js";
import { CASH_COPY } from "../lib/copy/cash.js";
import { fill } from "../lib/copy/fill.js";
import { OVERVIEW_COPY } from "../lib/copy/overview.js";
import { resolveMinorUnit } from "../lib/currency-scale.js";
import { Figure, type ValuedAmount } from "./Figure.js";
import { InstrumentIconTile } from "./InstrumentIconTile.js";
import { Card, DonutAllocation, Icon, type DonutSegment } from "./ui/index.js";

/**
 * `PositionsPieCard.tsx` — the dashboard's positions pie:
 * every held instrument's share of the total, largest first, as one large
 * donut with a per-position legend. It replaced the « Principales positions »
 * (top 5 + concentration) and « À surveiller » panels on the owner's
 * instruction: one bigger picture of *what the money is in*, rather than two
 * small lists.
 *
 * ## The light ring (the owner's review of 2026-12-04)
 *
 * The ring was 52px thick, cycled twelve hues by rank, carried a code on each
 * arc and gave « Liquidités » its own slice — on a portfolio a third in cash,
 * one yellow arc was a third of the picture. It read as heavy. It is now a
 * thin ring of the **positions only**, each arc in its **asset class's**
 * colour (a share is teal, an ETF blue: two or three hues, not twelve) with a
 * hairline gap between arcs. The centre states the invested share when there
 * is cash; the legend is one line per named arc (no code line), and never
 * names fewer positions than the ring draws; the folded « n autres
 * positions » share and « Liquidités » are one footer line under both. Sections below that describe the on-arc codes, the rank palette or
 * the cash slice record how the card got here.
 *
 * ## Every share is the apportioned one, never re-derived (AC127, UR-39)
 *
 * `allocation` arrives as a prop — the ONE `computeAllocation` result
 * `OverviewRoute` computes per render pass and already hands to
 * `ExposureStrip`. Each row's arc is its `units` (the integer 0.01 % count
 * largest-remainder apportionment produced) and the percentage printed beside
 * it is that row's `percentageText`; nothing here divides a `currentValue` by
 * a total. That is the same discipline `ExposureStrip.donutSegments` records,
 * for the same reason: two independent roundings could disagree with the
 * Positions screen's own per-row figures, and the pie would then be
 * approximately the portfolio rather than exactly it.
 *
 * ## The ring and its legend
 *
 * On the owner's second instruction the side legend went: each arc carries
 * the instrument's **code** — `HoldingResponse.symbol`, the ticker the
 * holdings read now carries for exactly this, or the three-letter monogram of
 * the display name when the instrument has none (the holdings tile's own
 * fallback, and never presented *as* a ticker). The instrument's **logo** is
 * in the legend row only: it used to be a marker outside the arc as well
 * (inside the band, then outside it), and since the owner's decision of 2026-09-25
 * the ring carries no markers — the same logo twice made the card heavy, and
 * the legend is where a logo sits next to the name. Hovering or focusing an arc puts the
 * name, the apportioned percentage and the value in the ring's centre;
 * clicking it opens the instrument, as the legend's link did.
 * `ui/DonutAllocation` owns the mechanics and decides per arc whether a code
 * fits and whether a marker has room.
 *
 * The ring is 240px across at every width, and that is
 * the whole graphic (no marker margin): the legend beside it keeps its columns
 * in the 3fr card, and a 390px phone has 318px of card to give it. (It was
 * 300px on a tablet or wider while the ring was the whole picture.)
 *
 * **The legend is visible again** (the owner's review of
 * 2026-09-24: a ring with codes only gave no ranking to read without
 * hovering). It sits beside the ring: dot · code · name · apportioned share ·
 * value for the {@link POSITIONS_PIE_LEGEND_ROWS} largest slices, then one
 * « n autres positions » row folding every remaining slice — the sub-2 % tail
 * included — whose share is the exact sum of their `units`. Hovering a row
 * lights its arc and vice versa: `ui/DonutAllocation` is controlled here
 * (`activeKind`/`onActiveKindChange`), so there is one active slice, not two.
 * The rows carry no links — the arcs are the keyboard path to an instrument,
 * one tab stop per position — and the head links to Positions for the rest.
 * The total value left the head: it is the hero's figure, one card up.
 *
 * **Palette order.** The twelve tokens are the same, reordered so the
 * lilac and sky hues never sit side by side: the dataviz validator fails that
 * pair (ΔE 3.9 deutan, 10.7 normal vision), and on the live ring it was
 * exactly the two arcs a reader could not tell apart.
 *
 * ## Every position at or above 2 %, then « Autres positions »
 *
 * The rule used to be "the ten largest"; following owner feedback,
 * it is **every position whose apportioned share is at least
 * {@link POSITIONS_PIE_MIN_SHARE_PERCENT} %** — a threshold on `units`, the
 * exact integer apportionment `allocation.ts` produces (10 000 = 100 %), so
 * the compare is `units >= 200` and no float is involved. The bar was 8 %
 * first; later owner feedback lowered it to 2 %. Up to fifty
 * positions can clear 2 % and the palette has twelve tokens, so colours
 * **cycle by rank**; the one seam case — no tail, and the last arc would wrap
 * to the first arc's colour — takes the next token instead, so no two
 * adjacent arcs ever share one. An arc too short for its code simply carries
 * none (`ui/DonutAllocation` draws a code only where it fits); hovering or
 * focusing it still puts the details in the centre. A
 * **floor** of {@link POSITIONS_PIE_MIN_NAMED} names the largest positions
 * even when fewer clear the bar: a ring that is one grey circle answers
 * nothing, and a diversified portfolio still deserves its three biggest
 * names. Everything else is **one** grey segment whose share is the **sum of
 * its rows' `units`** — an exact figure, formatted once here through the same
 * `units → percentageText` arithmetic `allocation.ts` uses (integer units, two
 * decimals, a French percent). It is a share of the total, not a position, so
 * it links nowhere; when every position clears the bar there is no tail.
 *
 * ## « Liquidités » — one named slice, never ranked (C-14)
 *
 * The cash row `cash-position.ts` adds to the one allocation is drawn as a
 * single slice labelled « Liquidités » in `--class-cash`, **after** every
 * position and « Autres positions »: it is outside the rank colour cycle (its
 * colour is the class's, locked) and never folded — neither into « Autres
 * positions » nor into the legend's « n autres positions » row. Zero cash has
 * no row at all; **negative** cash keeps its row in the allocation (the total
 * nets it) but draws no arc, and then the positions' apportioned shares sum
 * above 100 %, so the drawn arcs are renormalised over their own sum and the
 * ring closes (`drawnPercents`). The legend keeps the apportioned figures —
 * 133,33 % on a 200 holding beside -50 of cash is the truth of that total.
 *
 * ## What it costs
 *
 * Nothing: no query of its own. `holdings` is the combined read the KPI strip
 * and the exposure card already mount, and the donut is `ui/DonutAllocation`'s
 * inline SVG — no echarts on the dashboard, exactly as the dashboard layout
 * and `echarts-sole-importer.test.ts` require.
 */

/** A position with at least this share of the total gets its own arc (lowered from 8); the rest fold into « Autres positions ». */
export const POSITIONS_PIE_MIN_SHARE_PERCENT = 2;

/** The floor: the largest positions named even when fewer than this clear the share bar. */
export const POSITIONS_PIE_MIN_NAMED = 3;

/** Legend rows before the rest fold into one « n autres positions » row. */
export const POSITIONS_PIE_LEGEND_ROWS = 8;

/** `allocation.ts`'s own base: percentages are apportioned in integer units of 0.01 %. */
const UNITS_PER_PERCENT = 100;

/** The threshold in `units`: 2 % × 100 units per percent, compared exactly as integers. */
const MIN_SHARE_UNITS = new Decimal(POSITIONS_PIE_MIN_SHARE_PERCENT * UNITS_PER_PERCENT);
const ZERO = new Decimal(0);

const OTHERS_COLOR = "var(--chart-6)";
const OTHERS_KEY = "__AUTRES__";

/** The ring's size and thickness at every width, and the gap between two arcs along it. */
const RING = { size: 200, thickness: 18, gap: 2 } as const;

export interface PositionsPieCardProps {
  /** The combined holdings read — `undefined` while in flight. */
  readonly holdings: HoldingsResponse | undefined;
  /** The one apportionment per render pass, shared with `ExposureStrip` (AC127). */
  readonly allocation: AllocationResult;
}

/** The monogram's length — `HoldingsTable.tsx`'s `TILE_LETTERS`, the holdings tile's own fallback. */
const CODE_LETTERS = 3;

/** The arc's code: the ticker when the instrument has one, else the display name's monogram. */
export function sliceCode(holding: Pick<HoldingResponse, "symbol" | "displayName">): string {
  // `typeof`, not a null check: a fixture or an older server without the
  // field must fall back to the monogram, never print « undefined » on an arc.
  if (typeof holding.symbol === "string" && holding.symbol !== "") return holding.symbol;
  return holding.displayName.slice(0, CODE_LETTERS).toUpperCase();
}

/** A legend row: a position (with its holding for the name, the link and the value) or the folded tail. */
export interface PositionsPieSlice {
  readonly key: string;
  readonly label: string;
  /** The on-arc code — see {@link sliceCode}; `undefined` for « Autres positions », which has none to show. */
  readonly code: string | undefined;
  readonly color: string;
  /** Stroke geometry only — see {@link pieSlices}. */
  readonly percent: number;
  readonly percentText: string;
  readonly holding: HoldingResponse | undefined;
  /** The value the legend and the centre show — the holding's, or the cash total; `undefined` for a fold. */
  readonly value: ValuedAmount | undefined;
  /** The slice's apportioned integer units — what a folded legend row sums, exactly. */
  readonly units: Decimal;
  /** Positions in the slice: 1, or the tail's row count. */
  readonly count: number;
  /** The position's asset class — its arc's colour and its entry in the footer's class legend; `undefined` for the tail. */
  readonly classKind: string | undefined;
}

/** A visible legend row: a slice, or the fold of every slice past {@link POSITIONS_PIE_LEGEND_ROWS}. */
export interface PositionsPieLegendRow {
  readonly key: string;
  readonly label: string;
  readonly code: string | undefined;
  readonly color: string;
  readonly percentText: string;
  readonly holding: HoldingResponse | undefined;
  readonly value: ValuedAmount | undefined;
  /** The slice keys this row stands for — one, or every folded slice. */
  readonly kinds: readonly string[];
  readonly folded: boolean;
}
const MORE_KEY = "__PLUS__";

/**
 * The legend's rows: the first {@link POSITIONS_PIE_LEGEND_ROWS} slices as
 * they are, then — when any remain — one row whose share is the exact sum of
 * the remaining slices' `units` (the tail's already-summed units included) and
 * whose label counts the positions behind it. It carries no value: a sum of
 * `currentValue`s would be a new figure whose merged provenance this card
 * cannot know (the exposure card's own rule), so the row states the share only.
 */
export function legendRows(slices: readonly PositionsPieSlice[]): readonly PositionsPieLegendRow[] {
  const asRow = (slice: PositionsPieSlice): PositionsPieLegendRow => ({
    key: slice.key,
    label: slice.label,
    code: slice.code,
    color: slice.color,
    percentText: slice.percentText,
    holding: slice.holding,
    value: slice.value,
    kinds: [slice.key],
    folded: false,
  });
  // « Autres positions » is never a row of its own: it joins the fold, so the
  // rows are positions only and the fold is the one line for everything else.
  const positions = slices.filter((slice) => slice.key !== OTHERS_KEY);
  const shown = positions.slice(0, POSITIONS_PIE_LEGEND_ROWS).map(asRow);
  const rest = [
    ...positions.slice(POSITIONS_PIE_LEGEND_ROWS),
    ...slices.filter((slice) => slice.key === OTHERS_KEY),
  ];
  if (rest.length === 0) return shown;
  const units = rest.reduce((sum, slice) => sum.plus(slice.units), ZERO);
  const count = rest.reduce((sum, slice) => sum + slice.count, 0);
  return [
    ...shown,
    {
      key: MORE_KEY,
      label: fill(
        count === 1 ? OVERVIEW_COPY.positionsPieMoreOne : OVERVIEW_COPY.positionsPieMore,
        { count: String(count) },
      ),
      code: `+${String(count)}`,
      color: OTHERS_COLOR,
      percentText: formatUnitsAsPercentage(units),
      holding: undefined,
      value: undefined,
      kinds: rest.map((slice) => slice.key),
      folded: true,
    },
  ];
}

/**
 * The ring's slices: rows with a `units` value, largest first (tie-broken by
 * `instrumentId`, `allocation.ts`'s own tie-break), every one at or above
 * {@link POSITIONS_PIE_MIN_SHARE_PERCENT} % named — never fewer than
 * {@link POSITIONS_PIE_MIN_NAMED} — and the rest summed into « Autres ».
 * A row whose `units` is `undefined` (its own value unparseable or in another
 * currency) has no share to draw and is left out, as the exposure card leaves
 * it out of its kind subtotals.
 *
 * The cash row (`CASH_ROW_ID`) is not a slice: the ring is the positions'
 * own, so each arc is the position's units over the positions' sum and the
 * ring always closes — with cash, without, or with negative cash. The
 * figures printed stay the apportioned shares of the whole.
 */
export function pieSlices(
  allocation: AllocationResult,
  holdings: readonly HoldingResponse[],
): readonly PositionsPieSlice[] {
  const byId = new Map(holdings.map((holding) => [holding.instrumentId, holding]));
  const withUnits = allocation.rows.filter(
    (row): row is AllocationRowResult & { readonly units: Decimal } => row.units !== undefined,
  );
  const ranked = withUnits
    .filter((row) => row.instrumentId !== CASH_ROW_ID)
    .sort((a, b) => {
      const byUnits = b.units.comparedTo(a.units);
      if (byUnits !== 0) return byUnits;
      return a.instrumentId < b.instrumentId ? -1 : a.instrumentId > b.instrumentId ? 1 : 0;
    });

  // `units >= 200`, exact integers; the floor keeps the three largest when
  // fewer clear the bar. Both are ranks over the same sorted list, so the
  // named set is always a prefix of it and the tail is always the remainder.
  const clearing = ranked.filter((row) => row.units.gte(MIN_SHARE_UNITS)).length;
  // Never more arcs than the legend has rows: an arc the legend does not name
  // would be a colour with no key, so the ring and the legend fold the same tail.
  const namedCount = Math.min(
    ranked.length,
    POSITIONS_PIE_LEGEND_ROWS,
    Math.max(clearing, POSITIONS_PIE_MIN_NAMED),
  );
  const tail = ranked.slice(namedCount);
  const tailUnits = tail.reduce((sum, row) => sum.plus(row.units), ZERO);

  // One geometry pass in drawing order. `units` are whole counts, so
  // `Number.parseInt` on their string is total and exact; `× 100 ÷ Σ` keeps
  // one rounding, on the last step. A zero share draws a zero-length arc.
  const drawn = [
    ...ranked.slice(0, namedCount).map((row) => row.units),
    ...(tail.length > 0 ? [tailUnits] : []),
  ].map((units) => (units.gt(ZERO) ? Number.parseInt(units.toString(), 10) : 0));
  const drawnSum = drawn.reduce((sum, units) => sum + units, 0);
  const percentAt = (index: number): number =>
    drawnSum === 0 ? 0 : ((drawn[index] ?? 0) * 100) / drawnSum;

  const named: PositionsPieSlice[] = ranked.slice(0, namedCount).map((row, index) => {
    const holding = byId.get(row.instrumentId);
    return {
      key: row.instrumentId,
      label: holding?.displayName ?? row.instrumentId,
      code: holding === undefined ? undefined : sliceCode(holding),
      color: assetClassColor(row.kind),
      percent: percentAt(index),
      percentText: row.percentageText ?? formatUnitsAsPercentage(row.units),
      holding,
      value: holding?.currentValue,
      units: row.units,
      count: 1,
      classKind: row.kind,
    };
  });

  const slices: PositionsPieSlice[] = [...named];
  if (tail.length > 0) {
    slices.push({
      key: OTHERS_KEY,
      label: OVERVIEW_COPY.positionsPieOthers,
      code: undefined,
      color: OTHERS_COLOR,
      percent: percentAt(namedCount),
      percentText: formatUnitsAsPercentage(tailUnits),
      holding: undefined,
      value: undefined,
      units: tailUnits,
      count: tail.length,
      classKind: undefined,
    });
  }
  return slices;
}

/** The share of the total held in positions — the exact sum of the slices' apportioned `units`. */
export function investedPercentText(slices: readonly PositionsPieSlice[]): string {
  return formatUnitsAsPercentage(slices.reduce((sum, slice) => sum.plus(slice.units), ZERO));
}

/** The asset classes of the named arcs, in the app's class order — the footer's colour key. */
export function sliceClasses(slices: readonly PositionsPieSlice[]): readonly string[] {
  const kinds = new Set<string>();
  for (const slice of slices) if (slice.classKind !== undefined) kinds.add(slice.classKind);
  return [...kinds].sort((a, b) => assetClassRank(a) - assetClassRank(b));
}

export function PositionsPieCard({ holdings, allocation }: PositionsPieCardProps) {
  const navigate = useNavigate();
  const rows = holdings?.holdings ?? [];
  const slices = pieSlices(allocation, rows);
  const legend = legendRows(slices);
  const shown = legend.filter((row) => !row.folded);
  const more = legend.find((row) => row.folded);
  const classes = sliceClasses(slices);
  // « Liquidités »: off the ring, stated in the footer with its signed share.
  const cashRow = allocation.rows.find((row) => row.instrumentId === CASH_ROW_ID);
  const cashBlock = cashBlockOf(holdings);
  const cashValue: ValuedAmount | undefined =
    cashBlock === undefined ? undefined : cashFigure(cashBlock);
  const cashPositive = cashRow?.units?.gt(ZERO) === true;
  // One active slice for the ring and the legend together.
  const [activeKind, setActiveKind] = useState<string | undefined>(undefined);
  const segments: readonly DonutSegment[] = slices.map((slice) => {
    const holding = slice.holding;
    const value = slice.value;
    return {
      kind: slice.key,
      percent: slice.percent,
      color: slice.color,
      label: slice.label,
      percentText: slice.percentText,
      code: slice.code,
      // No `icon`: the marker outside the arc repeated the logo the legend
      // row carries. `code` stays for the centre's detail; an 18px band is
      // too thin for `ui/DonutAllocation` to draw it on the arc.
      valueText:
        value !== undefined ? (
          <Figure value={value} scale={resolveMinorUnit(value.currency)} showProvenance={false} />
        ) : undefined,
      onSelect:
        holding !== undefined
          ? () => {
              void navigate({
                to: "/instruments/$instrumentId",
                params: { instrumentId: holding.instrumentId },
              });
            }
          : undefined,
    };
  });
  const count = rows.length;

  return (
    <Card data-testid="positions-pie-card" aria-labelledby="positions-pie-heading">
      <div className="ov-card-head">
        <h2 id="positions-pie-heading" className="ov-card-title">
          {OVERVIEW_COPY.positionsPieTitle}
        </h2>
        <Link to="/holdings" data-testid="positions-pie-link" className="ov-card-link">
          {OVERVIEW_COPY.positionsPieAll}
          <Icon name="arrow-right" size="xs" />
        </Link>
      </div>

      <div className="ov-card-body ov-card-fill">
        {holdings !== undefined && count === 0 && slices.length === 0 && !cashPositive && (
          <p data-testid="positions-pie-empty" className="ov-note">
            {OVERVIEW_COPY.positionsPieEmpty}
          </p>
        )}

        {/* `computeAllocation`'s guard: no total, or shares that do not
            reconcile — stated, never drawn as a ring that looks complete. */}
        {count > 0 && slices.length === 0 && (
          <p data-testid="positions-pie-unavailable" className="ov-note">
            {OVERVIEW_COPY.positionsPieUnavailable}
          </p>
        )}

        {slices.length > 0 && (
          <div className="ov-pie">
            <DonutAllocation
              segments={segments}
              order="given"
              size={RING.size}
              thickness={RING.thickness}
              gap={RING.gap}
              showLegend={false}
              labelled
              activeKind={activeKind}
              onActiveKindChange={setActiveKind}
              testId="positions-pie"
              /* With cash beside the positions the centre says how much of
                 the total they are; without, the ring is the whole and the
                 count is the more useful line. */
              centerLabel={cashPositive ? OVERVIEW_COPY.positionsPieInvested : undefined}
              centerValue={
                cashPositive
                  ? investedPercentText(slices)
                  : fill(
                      count === 1
                        ? OVERVIEW_COPY.positionsPieCountOne
                        : OVERVIEW_COPY.positionsPieCountMany,
                      { count: String(count) },
                    )
              }
              label={OVERVIEW_COPY.positionsPieDonut}
            />
            {/* The visible legend — the ring's named arcs, sharing its active
                slice: dot · logo · name · share · value, one line each. */}
            <ul data-testid="positions-pie-legend" className="ov-pie-legend">
              {shown.map((row) => {
                const active = activeKind === row.key ? "true" : undefined;
                return (
                  <li
                    key={row.key}
                    data-testid="positions-pie-row"
                    data-kind={row.key}
                    data-active={active}
                    data-selectable={row.holding === undefined ? undefined : "true"}
                    className="ov-pie-row"
                    onMouseEnter={() => setActiveKind(row.key)}
                    onMouseLeave={() => setActiveKind(undefined)}
                    onClick={
                      row.holding === undefined
                        ? undefined
                        : () => {
                            void navigate({
                              to: "/instruments/$instrumentId",
                              params: { instrumentId: row.holding!.instrumentId },
                            });
                          }
                    }
                  >
                    <span
                      className="ov-pie-dot"
                      style={{ background: row.color }}
                      aria-hidden="true"
                    />
                    {/* The logo, where the tenant uploaded one; otherwise an
                        empty cell so the columns stay aligned (FR-314: no request). */}
                    <span className="ov-pie-icon" data-testid="positions-pie-row-icon">
                      {row.holding !== undefined && (
                        <InstrumentIconTile
                          instrumentId={row.holding.instrumentId}
                          hasIcon={row.holding.hasIcon}
                          size="slice"
                        >
                          {null}
                        </InstrumentIconTile>
                      )}
                    </span>
                    <span
                      data-testid="positions-pie-name"
                      className="ov-pie-name"
                      title={row.label}
                    >
                      {row.label}
                    </span>
                    <span data-testid="positions-pie-percent" className="ov-pie-percent k-num">
                      {row.percentText}
                    </span>
                    <span data-testid="positions-pie-value" className="ov-pie-value k-num">
                      {row.value !== undefined && (
                        <Figure
                          value={row.value}
                          scale={resolveMinorUnit(row.value.currency)}
                          showProvenance={false}
                        />
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* One line under the ring and its legend: what the arc colours mean,
            the positions the legend does not name, and the cash beside them. */}
        {(slices.length > 0 || cashPositive) && (
          <div className="ov-pie-foot" data-testid="positions-pie-foot">
            <ul className="ov-pie-classes" data-testid="positions-pie-classes">
              {classes.map((kind) => (
                <li key={kind} data-kind={kind}>
                  <span
                    className="ov-pie-dot"
                    style={{ background: assetClassColor(kind) }}
                    aria-hidden="true"
                  />
                  {assetClassLabel(kind)}
                </li>
              ))}
              {more !== undefined && (
                <li data-testid="positions-pie-more" data-kind={more.key}>
                  <span
                    className="ov-pie-dot"
                    style={{ background: more.color }}
                    aria-hidden="true"
                  />
                  {more.label}
                  <span data-testid="positions-pie-more-percent" className="ov-pie-percent k-num">
                    {more.percentText}
                  </span>
                </li>
              )}
            </ul>
            {cashRow !== undefined && (
              <p className="ov-pie-cash" data-testid="positions-pie-cash">
                <span className="ov-pie-cash-label">{CASH_COPY.label}</span>
                <span data-testid="positions-pie-cash-percent" className="ov-pie-percent k-num">
                  {cashRow.percentageText ??
                    (cashRow.units === undefined ? "" : formatUnitsAsPercentage(cashRow.units))}
                </span>
                {cashValue !== undefined && (
                  <span data-testid="positions-pie-cash-value" className="ov-pie-value k-num">
                    <Figure
                      value={cashValue}
                      scale={resolveMinorUnit(cashValue.currency)}
                      showProvenance={false}
                    />
                  </span>
                )}
              </p>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
