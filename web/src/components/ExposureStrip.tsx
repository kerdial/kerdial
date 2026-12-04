import { useState } from "react";
import { Decimal } from "@kerdial/core-decimal";
import { HOLDINGS_COPY } from "../lib/copy/holdings.js";
import { Card, Tabs, type TabItem } from "./ui/index.js";
import type { AllocationResult } from "../lib/allocation.js";
import { CASH_CLASS, assetClassColor, assetClassLabel } from "../lib/asset-class.js";
import { drawnPercents } from "../lib/cash-position.js";
import {
  CASH,
  UNCLASSIFIED,
  type ExposureBreakdown,
  type ExposureBucket,
} from "../lib/exposure-breakdown.js";
import { OTHER, displayBuckets } from "../lib/exposure-display.js";
import { SECTOR_UNCLASSIFIED_LABEL, sectorDisplayLabel } from "../lib/sector-display.js";
import { countryDisplayLabel } from "../lib/country-display.js";

/**
 * The dashboard's **exposure card** (UR-41's exposure block, restyled to the
 * Kerdial skin; IR-16's three dimensions) — "what am I exposed to", by instrument kind, by
 * country and by sector.
 *
 * ## One ranked list at a time, behind three tabs
 *
 * The card has been a 240px ring behind a segmented control, then three
 * stacked bars shown at once, each with a wrapped dot legend. The owner's
 * review of 2026-12-04 found the three multi-hue bars and their legends heavy:
 * the card is now a Type · Pays · Secteur tab strip over **one** ranked list —
 * a name, a thin bar and the share per row, bars on one baseline so close
 * shares compare exactly. The three panels are all rendered and the inactive
 * two are `hidden`, so a tab switch computes nothing.
 *
 * **Takes the `AllocationResult` as a prop; never calls `computeAllocation`
 * itself.** `OverviewRoute.tsx` computes it once per render pass and passes
 * the same object here and to `PositionsPieCard` — AC127's rule ("one
 * `computeAllocation` call per render pass"). The two breakdowns are second
 * *derivations* of the same units the route computes beside that call
 * (IR-16), so this component still
 * computes nothing and there is still exactly one apportionment per pass.
 *
 * **Labelled by what the data actually is.** For the type dimension,
 * `instrument.kind` is the classifier and the class colours and French labels
 * come from `asset-class.ts`'s locked map, so a kind is the same colour here
 * as in every other chart and chip. Sector and country
 * buckets are labelled through the app's single renderer for each code
 * (`sectorDisplayLabel`, `countryDisplayLabel` — the single-site rule) and are
 * all drawn in **one** hue: a row's name is beside its bar, so colour carries
 * no identity there. « Autres » and « Non classé » take the muted tone.
 *
 * **Sector and country are a breakdown of the securities alone** — shares,
 * ETFs and funds. The route apportions those against their own sum
 * (`exposure-scope.ts`), so each of the two lists adds up to 100 % of the
 * securities; cash, crypto-assets and the other kinds are on the type list
 * only. Each list's title says so, since its figures are not shares of the
 * whole portfolio. With no security held, the bar is replaced by one line.
 *
 * **« Non classé » is a bucket** (FR-13, FR-28, FR-29, AC-34). An ETF with no
 * weight set appears there in full, on both classified dimensions; one with a
 * set is split across it, what the set leaves uncovered staying in « Non
 * classé ». There is no spinner and no placeholder: the honest answer is a
 * labelled grey segment carrying the share.
 *
 * **No sentence under a list.** The card used to state the country basis and
 * to flag hand-entered weights under the bars; both were removed at the
 * owner's request.
 *
 * **The rows carry the percentage but no per-bucket money value.** There is
 * no per-kind monetary subtotal on the wire, and a client-side sum would be a
 * new figure whose merged provenance this card cannot know, so it could not
 * render through `<Figure>` honestly (the "omit what cannot be filled honestly" rule).
 *
 * Suppression follows `computeAllocation`'s own guards: when the total is
 * unavailable or the rows do not reconcile, `kindSubtotals` is empty by
 * construction and both breakdowns are `suppressed`, so the card says so once
 * instead of drawing bars that do not add up.
 */
export interface ExposureStripProps {
  readonly allocation: AllocationResult;
  /** IR-15's regrouping, by sector, of the securities' own allocation — computed by the route, never here. */
  readonly sectorBreakdown: ExposureBreakdown;
  /** The same, by country. */
  readonly countryBreakdown: ExposureBreakdown;
}

const ZERO = new Decimal(0);

type Dimension = "kind" | "country" | "sector";

const HEADING = "Exposition";

/** The dimensions in reading order — the two that usually carry several buckets first. */
const DIMENSION_TITLES: Readonly<Record<Dimension, string>> = {
  kind: "Type",
  country: "Pays",
  sector: "Secteur",
};

/** What the sector and country bars are a breakdown of — part of their title, since they are not shares of the whole. */
const SECURITIES_SCOPE = "actions, ETF et fonds";

/** In place of a sector or country bar when the portfolio holds no share, ETF or fund. */
const NO_SECURITIES_NOTE = "Aucune action, aucun ETF ni fonds en portefeuille.";

/** The one hue of a sector or country row — its name is beside it, so colour carries no identity. */
const BUCKET_COLOR = "var(--chart-1)";
/** « Autres » and « Non classé »: the muted tone an unknown kind already gets through `assetClassColor`. */
const NEUTRAL_COLOR = "var(--chart-6)";
const OTHER_LABEL = "Autres";

function bucketColor(bucketKey: string): string {
  if (bucketKey === UNCLASSIFIED || bucketKey === OTHER) return NEUTRAL_COLOR;
  // FR-745: the type list's « Liquidités » colour, so cash reads the same on every list.
  if (bucketKey === CASH) return assetClassColor(CASH_CLASS);
  return BUCKET_COLOR;
}

/**
 * FR-13's bucket label, through the app's single renderer for each code.
 * The « Non classé » bucket reuses `SECTOR_UNCLASSIFIED_LABEL` on
 * **both** dimensions, because it is one bucket ("this holding has no
 * classification on this dimension"), not the absence of a field on a detail
 * row (which is « Non renseigné »).
 */
function bucketLabel(dimension: Dimension, bucketKey: string): string {
  if (bucketKey === UNCLASSIFIED) return SECTOR_UNCLASSIFIED_LABEL;
  if (bucketKey === CASH) return assetClassLabel(CASH_CLASS);
  if (bucketKey === OTHER) return OTHER_LABEL;
  return dimension === "sector" ? sectorDisplayLabel(bucketKey) : countryDisplayLabel(bucketKey);
}

/** One segment of a bar: its key, label, colour, exact share text and the geometry-only width. */
export interface ExposureSegment {
  readonly key: string;
  readonly label: string;
  readonly color: string;
  readonly percentText: string;
  /**
   * Bar geometry only, 0–100. Summed from the apportioned integer `units`
   * (never re-derived from amounts, never parsed out of `percentText`) and
   * converted with `Number.parseInt` on an integer — the exact, total step
   * `PositionsPieCard` records; nothing displayed is derived from it.
   */
  readonly percent: number;
}

/**
 * The type bar: one segment per kind, in `kindSubtotals`' own order, coloured
 * by the locked class map — « Liquidités » (`CASH`) last, in `--class-cash`,
 * with its signed share.
 *
 * A kind whose share is zero or below gets no segment width: a **negative**
 * cash subtotal keeps its legend entry with the signed figure (« -33,33 % »),
 * but draws nothing, and the other segments are renormalised over their own
 * sum so the bar is full (`drawnPercents`, C-14).
 */
export function kindSegments(allocation: AllocationResult): readonly ExposureSegment[] {
  const unitsByKind = new Map<string, Decimal>();
  for (const row of allocation.rows) {
    if (row.units === undefined) continue;
    unitsByKind.set(row.kind, (unitsByKind.get(row.kind) ?? ZERO).plus(row.units));
  }
  const percents = drawnPercents(
    allocation.kindSubtotals.map((subtotal) => unitsByKind.get(subtotal.kind) ?? ZERO),
  );
  return allocation.kindSubtotals.map((subtotal, index) => ({
    key: subtotal.kind,
    label: assetClassLabel(subtotal.kind),
    color: assetClassColor(subtotal.kind),
    percentText: subtotal.percentageText,
    percent: percents[index] ?? 0,
  }));
}

/** A sector or country bar: one segment per bucket, in the order given (`displayBuckets`: named, « Autres », « Non classé »). */
export function bucketSegments(
  dimension: Dimension,
  buckets: readonly ExposureBucket[],
): readonly ExposureSegment[] {
  // Negative cash is a negative « Liquidités » bucket (FR-745): the same
  // signed legend entry, omission and renormalisation as the type bar (C-14).
  const percents = drawnPercents(buckets.map((bucket) => bucket.units));
  return buckets.map((bucket, index) => ({
    key: bucket.bucketKey,
    label: bucketLabel(dimension, bucket.bucketKey),
    color: bucketColor(bucket.bucketKey),
    percentText: bucket.percentageText,
    percent: percents[index] ?? 0,
  }));
}

interface DimensionPanelProps {
  readonly dimension: Dimension;
  readonly active: boolean;
  readonly segments: readonly ExposureSegment[];
  /** What the list is a breakdown of, when that is not the whole portfolio. */
  readonly scope?: string;
  /** Shown in place of the list when there is nothing to break down. */
  readonly emptyNote?: string;
}

/**
 * A row's bar width, 0–100 of the track: its share over the panel's largest,
 * so the first row fills the track and the others compare against it. Geometry
 * only — the figure beside the bar is the apportioned `percentText`.
 */
function barWidths(segments: readonly ExposureSegment[]): readonly number[] {
  const largest = segments.reduce((max, segment) => Math.max(max, segment.percent), 0);
  return segments.map((segment) =>
    largest > 0 && segment.percent > 0 ? (segment.percent * 100) / largest : 0,
  );
}

function DimensionPanel({ dimension, active, segments, scope, emptyNote }: DimensionPanelProps) {
  const title = DIMENSION_TITLES[dimension];
  const empty = emptyNote !== undefined && segments.length === 0;
  const legendId =
    dimension === "kind" ? "exposure-strip-subtotals" : `exposure-strip-buckets-${dimension}`;
  const widths = barWidths(segments);
  return (
    <section
      className="ov-dim"
      role="tabpanel"
      hidden={!active}
      data-testid={`exposure-strip-${dimension}`}
      data-dimension={dimension}
      aria-labelledby={`exposure-strip-${dimension}-title`}
    >
      {/* The tab already names the dimension: the title is drawn only where it
          carries the scope, and stays in the tree as the panel's name. */}
      <h3 id={`exposure-strip-${dimension}-title`} className="micro-label ov-dim-title">
        {title}
        {scope !== undefined && (
          <span data-testid={`exposure-strip-${dimension}-scope`}>{` · ${scope}`}</span>
        )}
      </h3>
      {empty ? (
        <p data-testid={`exposure-strip-${dimension}-empty`} className="ov-note">
          {emptyNote}
        </p>
      ) : (
        <dl className="ov-rank" data-testid={legendId}>
          {segments.map((segment, index) => (
            <div key={segment.key} className="ov-rank-row">
              <dt className="ov-rank-label" data-testid={`exposure-strip-${dimension}-label`}>
                {segment.label}
              </dt>
              {/* A share of zero or below has no width to draw (C-14); the
                  figure beside the empty track still states it. */}
              <dd className="ov-rank-track" aria-hidden="true">
                {segment.percent > 0 && (
                  <span
                    className="ov-rank-fill"
                    data-testid="exposure-strip-segment"
                    data-kind={segment.key}
                    style={{ width: `${String(widths[index] ?? 0)}%`, background: segment.color }}
                  />
                )}
              </dd>
              <dd
                className="ov-rank-pct k-num"
                data-testid={
                  dimension === "kind"
                    ? `exposure-strip-percentage-${segment.key}`
                    : `exposure-strip-bucket-percentage-${dimension}-${segment.key}`
                }
              >
                {segment.percentText}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/** Largest share first; equal shares keep the order they came in. */
function ranked(segments: readonly ExposureSegment[]): readonly ExposureSegment[] {
  return segments
    .map((segment, index) => ({ segment, index }))
    .sort((a, b) => b.segment.percent - a.segment.percent || a.index - b.index)
    .map(({ segment }) => segment);
}

const TABS: readonly TabItem[] = (["kind", "country", "sector"] as const).map((dimension) => ({
  key: dimension,
  label: DIMENSION_TITLES[dimension],
}));

export function ExposureStrip({
  allocation,
  sectorBreakdown,
  countryBreakdown,
}: ExposureStripProps) {
  const unavailable = allocation.kindSubtotals.length === 0;
  const [dimension, setDimension] = useState<Dimension>("kind");

  return (
    <Card data-testid="exposure-strip" aria-labelledby="exposure-strip-heading">
      <div className="ov-card-head">
        <h2 id="exposure-strip-heading" className="ov-card-title">
          {HEADING}
        </h2>
      </div>

      <div className="ov-card-body ov-card-fill">
        {unavailable ? (
          /* `computeAllocation`'s own two guards, worded as they already were —
             once, since all three dimensions are derived from the same units. */
          <p data-testid="exposure-strip-unavailable" className="ov-note">
            {allocation.totalUnavailable
              ? HOLDINGS_COPY.exposureTotalUnavailable
              : HOLDINGS_COPY.exposureUnreconciled}
          </p>
        ) : (
          <div className="ov-dims">
            <Tabs
              items={TABS}
              active={dimension}
              label={HEADING}
              onSelect={(key) => setDimension(key as Dimension)}
            />
            <DimensionPanel
              dimension="kind"
              active={dimension === "kind"}
              segments={ranked(kindSegments(allocation))}
            />
            <DimensionPanel
              dimension="country"
              active={dimension === "country"}
              segments={bucketSegments("country", displayBuckets(countryBreakdown))}
              scope={SECURITIES_SCOPE}
              emptyNote={NO_SECURITIES_NOTE}
            />
            <DimensionPanel
              dimension="sector"
              active={dimension === "sector"}
              segments={bucketSegments("sector", displayBuckets(sectorBreakdown))}
              scope={SECURITIES_SCOPE}
              emptyNote={NO_SECURITIES_NOTE}
            />
          </div>
        )}
      </div>
    </Card>
  );
}
