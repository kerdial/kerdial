import type { ReactNode } from "react";
import { Decimal } from "@kerdial/core-decimal";
import { Figure, type ValuedAmount } from "./Figure.js";
import {
  Card,
  DefinitionHint,
  DeltaValue,
  DonutAllocation,
  GlossaryHint,
  Icon,
  Sparkline,
  deltaSign,
  type DeltaSign,
} from "./ui/index.js";
import type { HoldingsResponse, OverviewResponse } from "../lib/api-client.js";
import { CASH_CLASS } from "../lib/asset-class.js";
import { cashFigure, shownCash, unconvertedText } from "../lib/cash-position.js";
import type { ValuePoint } from "../lib/chart-series.js";
import { CASH_COPY } from "../lib/copy/cash.js";
import { fill } from "../lib/copy/fill.js";
import { OVERVIEW_COPY } from "../lib/copy/overview.js";
import { resolveMinorUnit } from "../lib/currency-scale.js";
import { formatFrenchShortDate } from "../lib/format-date.js";
import {
  overviewDayChangePercentageText,
  sumDecimalAmounts,
  unrealizedGainLossPercentageText,
} from "../lib/positions.js";
import { toAutomatedFigure } from "../lib/synthetic-figure.js";
import { formatFreshnessCopy } from "../hooks/use-calc-epoch-freshness.js";
import { ReturnUnavailable } from "./ReturnUnavailable.js";

/**
 * The dashboard's **hero** (UR-41, the top summary): the total, the value
 * chart across the card, a row of indicator tiles, and one line of caveats.
 *
 * ## Chart-wide, tiles under it (the owner's review of 2026-12-04)
 *
 * The hero was two columns — six figures, each with its own provenance
 * badges, dotted underline and « ? », beside the chart. It read as busy. It is
 * now one column: the total, then the `chart` slot at the card's full width
 * (`OverviewRoute` fills it with `PortfolioValueChart`, or with that read's
 * own loading/error/empty state — UR-36: a refused series never blanks the
 * figures), then the tiles.
 *
 * - **« Variation du jour »** — the amount, its percentage, and a sparkline
 *   of the last points of the value series, captioned with the date it starts.
 * - **« Gain sur capital investi »**, **« Plus/moins-value latente »**,
 *   **« TWR »** (with MWR and the window under it) — a tinted tile each: the
 *   percentage large, the amount under it, the tint and the icon from the sign.
 * - **« Liquidités »** — a small ring of its share of the total, the share
 *   and the amount.
 *
 * A tile row was removed on 2026-09-24 because three cards repeated what the
 * hero already said; this row replaces the hero's figure grid instead of
 * repeating it.
 *
 * ## One line of caveats instead of badges on every figure
 *
 * Every figure here renders with `showProvenance={false}`: no « M », clock or
 * pin beside a number. What they said is stated once, in the foot, from the
 * **total's** own provenance — the aggregate every other figure on the card is
 * a part of: delayed quotes, how many inputs were entered by hand, how many
 * are stale, a pinned rate. `<Figure>` keeps its stale colour, which is about
 * the figure's validity rather than its source.
 *
 * **The gain tile is the chart's own last point.** Value minus net
 * contributions, a `Decimal` difference of the two decimal strings, over the
 * net contributions — the same ratio guard as the latent percentage, so a
 * zero or negative base shows the amount alone.
 *
 * **The cash share is the allocation's.** The route hands in the « Liquidités »
 * row's apportioned `percentageText` and its drawn percent; nothing here
 * divides the cash by the total.
 *
 * **The percentage is the point of the P&L line.** `OverviewResponse` carries
 * no cost basis and no aggregate percentage, so before UR-41 the dashboard
 * could only state an absolute gain — "+12 400 EUR" without "of what".
 * `costBasis` *is* on every `HoldingResponse` (all in the EUR base currency),
 * so the total is summed client-side with `@kerdial/core-decimal` via
 * `sumDecimalAmounts`, exactly as Positions and the portfolio workspace do. It
 * renders `—` rather than `0 %` or `∞` when the basis is zero or unparseable
 * (`unrealizedGainLossPercentageText`'s own guard).
 *
 * **The sign colour comes from the decimal amount, not from the formatted
 * text.** `deltaSign` is handed the wire decimal for every chip and tint. It
 * tolerates formatted text since the kit fix that came out of this screen,
 * but the raw amount is what it is documented to prefer. Green is reserved
 * for money coming in and red for an actual loss; zero is neither.
 *
 * **The absolute P/L renders through `<Figure>` and keeps `<Figure>`'s own
 * colour.** `<Figure>` uses its text colour to signal a *stale* price, and
 * repainting it from this stylesheet would erase that signal on exactly the
 * figure it matters most for. The sign lives on the delta chip beside it.
 *
 * **TWR/MWR `reason` strings are rendered verbatim and never switched on.**
 * They are free-form strings on the wire, not an enum, so this branches only
 * on the `available`/`converged` booleans.
 *
 * **Freshness is the fetch time and nothing else.** There is no
 * `lastRecalculatedAt` anywhere: `portfolio.updatedAt` is bumped by a plain
 * rename too, so `formatFreshnessCopy` says «données récupérées à HH:MM», a
 * fact this client owns. The `calcEpoch` counter is no longer displayed
 * (asked for 2026-09-08).
 *
 * **The total includes the cash, and says so (portfolio-cash FR-685,
 * PC-L10).** `overview.totalValue` is holdings plus the as-of cash since
 * that cycle, so under it the hero states the cash part as « Liquidités »,
 * from the same response's `cash.totalBase` — never a client-side difference.
 * A currency the server could not convert is named beside it (« taux
 * indisponible : USD », PC-L2), so a partial total is never a silent one.
 * Zero cash shows no line, as it shows no Positions row (PC-L3).
 *
 * **Still not rendered:** Sharpe — no honest
 * source for it.
 */
export interface DashboardKpiStripProps {
  readonly overview: OverviewResponse;
  /** The combined holdings, solely to sum `costBasis` for the percentage — `undefined` while that read is still in flight, in which case the percentage shows `—`. */
  readonly holdings: HoldingsResponse | undefined;
  readonly dataUpdatedAt: number | undefined;
  /** The selected window as a qualifier (`periodPhrase`), stated beside TWR and MWR so a bare percentage says what it spans. */
  readonly periodPhrase: string;
  /** The value chart or its own state, across the card. */
  readonly chart?: ReactNode;
  /** The value series and its net contributions, as the chart draws them — the day tile's sparkline and the gain tile. */
  readonly series?: {
    readonly value: readonly ValuePoint[];
    readonly contributions: readonly ValuePoint[];
  };
  /** The allocation's « Liquidités » share: its apportioned text and the 0–100 geometry of its ring. */
  readonly cashShare?: { readonly text: string; readonly percent: number };
}

/** Points the day tile's sparkline draws — the most recent ones of the series. */
export const HERO_SPARK_POINTS = 30;

const TONE_ICON = { gain: "trending-up", loss: "trending-down", flat: "arrow-right" } as const;

/** The caveats the per-figure badges used to carry, read once off the total's provenance. */
export function heroCaveats(total: ValuedAmount): readonly string[] {
  const { derivedFrom, summary, fxSource, priceIsStale } = total.provenance;
  const caveats: string[] = [];
  if (derivedFrom.includes("DELAYED_QUOTE")) caveats.push(OVERVIEW_COPY.heroDelayed);
  const manual = summary?.manualInputCount ?? (derivedFrom.includes("MANUAL_PRICE") ? 1 : 0);
  if (manual > 0) {
    caveats.push(
      fill(manual === 1 ? OVERVIEW_COPY.heroManualOne : OVERVIEW_COPY.heroManualMany, {
        count: String(manual),
      }),
    );
  }
  const stale = summary?.staleInputCount ?? (priceIsStale === true ? 1 : 0);
  if (stale > 0) {
    caveats.push(
      fill(stale === 1 ? OVERVIEW_COPY.heroStaleOne : OVERVIEW_COPY.heroStaleMany, {
        count: String(stale),
      }),
    );
  }
  if (
    summary?.pinnedFxPresent === true ||
    fxSource === "USER_PINNED" ||
    derivedFrom.includes("PINNED_FX")
  ) {
    caveats.push(OVERVIEW_COPY.heroPinnedFx);
  }
  return caveats;
}

interface ToneTileProps {
  readonly testId: string;
  readonly tone: DeltaSign;
  readonly label: ReactNode;
  readonly big: ReactNode;
  readonly sub: ReactNode;
}

/** A tinted tile: the label and the sign's icon, the large figure, the line under it. */
function ToneTile({ testId, tone, label, big, sub }: ToneTileProps) {
  return (
    <div className="ov-kpi-tile" data-tone={tone} data-testid={testId}>
      <div className="ov-kpi-head">
        <span className="micro-label">{label}</span>
        <span className="ov-kpi-icon" aria-hidden="true">
          <Icon name={TONE_ICON[tone]} size="sm" />
        </span>
      </div>
      <div className="ov-kpi-big">{big}</div>
      <div className="ov-kpi-sub">{sub}</div>
    </div>
  );
}

export function DashboardKpiStrip({
  overview,
  holdings,
  dataUpdatedAt,
  periodPhrase,
  chart,
  series,
  cashShare,
}: DashboardKpiStripProps) {
  const totalCostBasis =
    holdings === undefined
      ? undefined
      : sumDecimalAmounts(holdings.holdings.map((h) => h.costBasis.amount));

  const gainPercentage =
    totalCostBasis === undefined
      ? undefined
      : unrealizedGainLossPercentageText(
          overview.unrealizedGainLoss.amount,
          // `sumDecimalAmounts` returns a `Decimal`; the helper takes wire
          // decimal *strings* on both sides, so this round-trips through
          // `toString()` rather than re-implementing the division here.
          totalCostBasis.toString(),
        );

  const sign = deltaSign(overview.unrealizedGainLoss.amount);
  const cash = shownCash(overview);
  const cashNote = cash === undefined ? undefined : unconvertedText(cash);
  const currency = overview.totalValue.currency;
  const scale = resolveMinorUnit(currency);

  // Every tint from the wire decimal, never from formatted text: a negative
  // day or return reads red at a glance, and zero stays neutral.
  const dayChangeSign = deltaSign(overview.dayChange?.amount);
  const dayChangePercentage =
    overview.dayChange === undefined
      ? undefined
      : overviewDayChangePercentageText(overview.dayChange.amount, overview.totalValue.amount);
  const twrSign = overview.return.twr.available
    ? deltaSign(overview.return.twr.cumulative ?? "0")
    : "flat";

  // The gain on invested capital: the chart's last point, value less net
  // contributions — a `Decimal` difference of the two original strings.
  const lastValue = series?.value.at(-1);
  const lastContribution = series?.contributions.find((point) => point.date === lastValue?.date);
  const investedGain =
    lastValue === undefined || lastContribution === undefined
      ? undefined
      : new Decimal(lastValue.amount).minus(new Decimal(lastContribution.amount)).toString();
  const investedGainPercentage =
    investedGain === undefined || lastContribution === undefined
      ? undefined
      : // The same ratio and the same zero-base guard as the latent percentage.
        unrealizedGainLossPercentageText(investedGain, lastContribution.amount);
  const investedGainSign = deltaSign(investedGain);

  const spark = series?.value.slice(-HERO_SPARK_POINTS) ?? [];
  const caveats = heroCaveats(overview.totalValue);

  return (
    <div data-testid="dashboard-kpi-strip" className="ov-summary">
      <Card padding="lg" data-testid="overview-hero">
        <div className="ov-hero">
          <div className="ov-hero-fig">
            <span className="micro-label">{OVERVIEW_COPY.totalValue}</span>
            <div data-testid="overview-total-value" className="ov-hero-value">
              <Figure value={overview.totalValue} scale={scale} showProvenance={false} />
            </div>
          </div>

          {chart !== undefined && (
            <div className="ov-hero-chart" data-testid="overview-hero-chart">
              {chart}
            </div>
          )}

          <div className="ov-kpi" data-testid="overview-kpis">
            {/* FR-263: price move only (flows never read as day gains);
                absent means at least one holding has no previous close, and
                the tile says so rather than inventing a zero. */}
            <div className="ov-kpi-tile" data-testid="overview-day-change">
              <div className="ov-kpi-head">
                <span className="micro-label">
                  {OVERVIEW_COPY.dayChange}
                  <DefinitionHint
                    definition={OVERVIEW_COPY.dayChangeHint}
                    testId="stat-tile-hint"
                  />
                </span>
              </div>
              <div className="ov-kpi-value">
                {overview.dayChange !== undefined ? (
                  <span
                    data-testid="overview-day-change-value"
                    className={`ov-tile-${dayChangeSign}`}
                  >
                    <Figure
                      value={overview.dayChange}
                      scale={resolveMinorUnit(overview.dayChange.currency)}
                      showProvenance={false}
                    />
                  </span>
                ) : (
                  <span
                    data-testid="overview-day-change-unavailable"
                    className="ov-tile-unavailable"
                  >
                    {OVERVIEW_COPY.dayChangeUnavailable}
                  </span>
                )}
                {dayChangePercentage !== undefined && (
                  <span data-testid="overview-day-change-percentage">
                    <DeltaValue text={dayChangePercentage} sign={dayChangeSign} chip size="sm" />
                  </span>
                )}
              </div>
              {spark.length >= 2 && (
                <>
                  <div className="ov-kpi-spark" data-testid="overview-day-spark">
                    <Sparkline
                      data={spark.map((point) => point.value)}
                      width={160}
                      height={36}
                      fill={false}
                      strokeWidth={1.5}
                      label={OVERVIEW_COPY.heroSparkLabel}
                    />
                  </div>
                  <div className="ov-kpi-sub">
                    {fill(OVERVIEW_COPY.heroSparkSince, {
                      date: formatFrenchShortDate(spark[0]!.date),
                    })}
                  </div>
                </>
              )}
            </div>

            {investedGain !== undefined && (
              <ToneTile
                testId="overview-gain"
                tone={investedGainSign}
                label={OVERVIEW_COPY.heroGain}
                big={
                  <span data-testid="overview-gain-percentage" className="k-num">
                    {investedGainPercentage ?? "—"}
                  </span>
                }
                sub={
                  <span data-testid="overview-gain-amount">
                    <Figure
                      value={toAutomatedFigure(investedGain, currency)}
                      scale={scale}
                      showProvenance={false}
                    />
                  </span>
                }
              />
            )}

            <ToneTile
              testId="overview-unrealized"
              tone={sign}
              label={
                <>
                  {OVERVIEW_COPY.unrealized}
                  <GlossaryHint term="unrealized" />
                </>
              }
              big={
                <span data-testid="overview-unrealized-percentage" className="k-num">
                  {gainPercentage ?? "—"}
                </span>
              }
              sub={
                <span data-testid="overview-unrealized-gain-loss">
                  <Figure
                    value={overview.unrealizedGainLoss}
                    scale={resolveMinorUnit(overview.unrealizedGainLoss.currency)}
                    showProvenance={false}
                  />
                </span>
              }
            />

            {/* TWR large, MWR and the window they both span under it. */}
            <ToneTile
              testId="overview-returns"
              tone={twrSign}
              label={
                <>
                  {OVERVIEW_COPY.twr}
                  <GlossaryHint term="twr" />
                </>
              }
              big={
                overview.return.twr.available ? (
                  <span data-testid="overview-twr">
                    <Figure
                      value={toAutomatedFigure(overview.return.twr.cumulative ?? "0")}
                      kind="percentage"
                      showProvenance={false}
                    />
                  </span>
                ) : (
                  <span data-testid="overview-twr-unavailable" className="ov-tile-unavailable">
                    <ReturnUnavailable
                      reasonCode={overview.return.twr.reasonCode}
                      reason={overview.return.twr.reason}
                    />
                  </span>
                )
              }
              sub={
                <span data-testid="overview-returns-mwr" className="ov-kpi-mwr">
                  <span>
                    {OVERVIEW_COPY.mwr}
                    <GlossaryHint term="mwr" />
                  </span>
                  {overview.return.mwr.converged ? (
                    <span data-testid="overview-mwr">
                      <Figure
                        value={toAutomatedFigure(overview.return.mwr.rate ?? "0")}
                        kind="percentage"
                        showProvenance={false}
                      />
                    </span>
                  ) : (
                    <span data-testid="overview-mwr-unavailable" className="ov-tile-unavailable">
                      <ReturnUnavailable
                        reasonCode={overview.return.mwr.reasonCode}
                        reason={overview.return.mwr.reason}
                      />
                    </span>
                  )}
                  <span className="ov-tile-period">{periodPhrase}</span>
                </span>
              }
            />

            {/* portfolio-cash FR-685: the total includes the cash, and the
                tile states that part from the same response's `cash`. */}
            {cash !== undefined && (
              <div className="ov-kpi-tile" data-testid="overview-cash">
                <div className="ov-kpi-head">
                  <span className="micro-label">{CASH_COPY.label}</span>
                </div>
                <div className="ov-kpi-cash">
                  {cashShare !== undefined && cashShare.percent > 0 && (
                    <DonutAllocation
                      segments={[{ kind: CASH_CLASS, percent: cashShare.percent }]}
                      size={40}
                      thickness={6}
                      showLegend={false}
                      label={OVERVIEW_COPY.heroCashRing}
                    />
                  )}
                  {cashShare !== undefined && (
                    <span data-testid="overview-cash-share" className="ov-kpi-value k-num">
                      {cashShare.text}
                    </span>
                  )}
                </div>
                <div className="ov-kpi-sub">
                  <span data-testid="overview-cash-value">
                    <Figure
                      value={cashFigure(cash)}
                      scale={resolveMinorUnit(cash.currency)}
                      showProvenance={false}
                    />
                  </span>
                  {cashNote !== undefined && (
                    <span data-testid="overview-cash-unconverted" className="ov-tile-period">
                      {cashNote}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <p data-testid="overview-freshness" className="ov-hero-foot">
            {formatFreshnessCopy(dataUpdatedAt)}
            {caveats.map((caveat) => (
              <span key={caveat} data-testid="overview-caveat">{` · ${caveat}`}</span>
            ))}
          </p>
        </div>
      </Card>
    </div>
  );
}
