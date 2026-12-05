import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { ClosedPositionResponse } from "../lib/api-client.js";
import { assetClassLabel } from "../lib/asset-class.js";
import { CLOSED_POSITIONS_COPY } from "../lib/copy/closed-positions.js";
import { fill } from "../lib/copy/fill.js";
import { resolveMinorUnit } from "../lib/currency-scale.js";
import { PANEL_SLIDE_MS, useLingering } from "../hooks/use-lingering.js";
import {
  closedPositionResultLabel,
  closedPositionReturnPercentageText,
  sumDecimalAmounts,
} from "../lib/positions.js";
import { toAutomatedFigure } from "../lib/synthetic-figure.js";
import { DeltaValue, deltaSign, Dialog, Icon } from "./ui/index.js";
import { ClosedPositionSaleLots } from "./ClosedPositionSaleLots.js";
import { Figure } from "./Figure.js";
import { InstrumentIconTile } from "./InstrumentIconTile.js";

export interface ClosedPositionsCardListProps {
  readonly closedPositions: readonly ClosedPositionResponse[];
  /** Supplied only by the tenant-wide view — see `<ClosedPositionSaleLots>`'s own prop of this name. */
  readonly portfolioNameById?: ReadonlyMap<string, string>;
}

/** The mono tile is a monogram, never a ticker — see `HoldingsTable.tsx`'s header. */
const TILE_LETTERS = 3;

/** The day the line was sold out: its last sale. ISO dates compare as text. */
function closedOn(position: ClosedPositionResponse): string | undefined {
  return position.realizedGains.reduce<string | undefined>(
    (latest, gain) => (latest === undefined || gain.tradeDate > latest ? gain.tradeDate : latest),
    undefined,
  );
}

interface Tally {
  readonly amount: string;
  readonly count: number;
}

/**
 * What the closed lines brought in all, and how that splits between the ones
 * that ended up and the ones that ended down. Stated only when every line's
 * result is in one currency — it is the base currency, so in practice always.
 */
function summarize(closedPositions: readonly ClosedPositionResponse[]) {
  const currency = closedPositions[0]?.totalRealizedGainBase.currency;
  if (
    currency === undefined ||
    closedPositions.some(
      (p) =>
        p.totalRealizedGainBase.currency !== currency ||
        p.totalDisposedCostBasisBase.currency !== currency,
    )
  ) {
    return undefined;
  }
  const tally = (sign: "gain" | "loss"): Tally => {
    const amounts = closedPositions
      .map((p) => p.totalRealizedGainBase.amount)
      .filter((amount) => deltaSign(amount) === sign);
    return { amount: sumDecimalAmounts(amounts).toString(), count: amounts.length };
  };
  const total = sumDecimalAmounts(
    closedPositions.map((p) => p.totalRealizedGainBase.amount),
  ).toString();
  const cost = sumDecimalAmounts(
    closedPositions.map((p) => p.totalDisposedCostBasisBase.amount),
  ).toString();
  return {
    currency,
    total,
    rateText: closedPositionReturnPercentageText(total, cost),
    gains: tally("gain"),
    losses: tally("loss"),
  };
}

function lines(count: number): string {
  return fill(
    count === 1 ? CLOSED_POSITIONS_COPY.summaryLinesOne : CLOSED_POSITIONS_COPY.summaryLinesMany,
    { count: String(count) },
  );
}

/**
 * The « Clôturées » tab on a phone, on the open lines' grammar
 * (`PositionsCompactList.tsx`): a summary — what the closed lines realised in
 * all, gains and losses apart — then one two-row line per instrument: its
 * name, class and closing day; its result and return.
 *
 * A line is a button. Pressing it raises a sheet with the rest: the cost sold,
 * the native result, the currency part, the itemised sales
 * (`<ClosedPositionSaleLots>`, the same component the desktop table opens) and
 * the two actions a closed line has.
 *
 * `HoldingsRoute.tsx` mounts **exactly one** of this and
 * `<ClosedPositionsTable>`, gated on `useMediaQuery(DESKTOP_BREAKPOINT_QUERY)`
 * (F5) — never both with one CSS-hidden.
 *
 * Money goes through `<Figure>` only; the tint is `data-sign` plus a CSS rule,
 * and the direction is always also stated in words (UR-46/AC-329) — visibly in
 * the sheet, to assistive technology on the row, where the sign of the figure
 * already carries it.
 */
export function ClosedPositionsCardList({
  closedPositions,
  portfolioNameById,
}: ClosedPositionsCardListProps) {
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const selected =
    selectedId === undefined
      ? undefined
      : closedPositions.find((position) => position.instrumentId === selectedId);
  // Kept while the sheet slides away, so its content does not blank.
  const shown = useLingering(selected, PANEL_SLIDE_MS);
  const summary = useMemo(() => summarize(closedPositions), [closedPositions]);

  return (
    <div data-testid="closed-positions-card-list" className="pos-mlist">
      {summary !== undefined && (
        <section className="k-card k-card-default k-card-pad-lg">
          <div className="pos-hero" data-testid="closed-positions-summary">
            <div className="pos-hero-total">
              <span className="micro-label">{CLOSED_POSITIONS_COPY.columnRealized}</span>
              <span
                className="pos-hero-figure closed-realized-total"
                data-sign={deltaSign(summary.total)}
                data-testid="closed-positions-total"
              >
                <Figure
                  value={toAutomatedFigure(summary.total, summary.currency)}
                  scale={resolveMinorUnit(summary.currency)}
                  showProvenance={false}
                />
              </span>
              {summary.rateText !== undefined && (
                <span className="pos-tile-sub" data-testid="closed-positions-total-rate">
                  <DeltaValue text={summary.rateText} sign={deltaSign(summary.total)} size="sm" />{" "}
                  {CLOSED_POSITIONS_COPY.summaryRate}
                </span>
              )}
            </div>
            <div className="pos-tiles pos-tiles-pair">
              <div
                className="pos-tile"
                data-tone={summary.gains.count > 0 ? "gain" : undefined}
                data-testid="closed-positions-gains"
              >
                <span className="micro-label">{CLOSED_POSITIONS_COPY.summaryGains}</span>
                <span className="pos-tile-big">
                  <Figure
                    value={toAutomatedFigure(summary.gains.amount, summary.currency)}
                    scale={resolveMinorUnit(summary.currency)}
                    showProvenance={false}
                  />
                </span>
                <span className="pos-tile-sub">{lines(summary.gains.count)}</span>
              </div>
              <div
                className="pos-tile"
                data-tone={summary.losses.count > 0 ? "loss" : undefined}
                data-testid="closed-positions-losses"
              >
                <span className="micro-label">{CLOSED_POSITIONS_COPY.summaryLosses}</span>
                <span className="pos-tile-big">
                  <Figure
                    value={toAutomatedFigure(summary.losses.amount, summary.currency)}
                    scale={resolveMinorUnit(summary.currency)}
                    showProvenance={false}
                  />
                </span>
                <span className="pos-tile-sub">{lines(summary.losses.count)}</span>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="pos-mgroup">
        <ul className="pos-mrows">
          {closedPositions.map((position) => {
            const sign = deltaSign(position.totalRealizedGainBase.amount);
            const returnText = closedPositionReturnPercentageText(
              position.totalRealizedGainBase.amount,
              position.totalDisposedCostBasisBase.amount,
            );
            const date = closedOn(position);

            return (
              <li key={position.instrumentId} data-testid="closed-position-card">
                <button
                  type="button"
                  className="pos-mrow pos-mrow-button"
                  data-testid="closed-position-row-detail"
                  data-selected={position.instrumentId === selectedId ? "true" : undefined}
                  aria-label={fill(CLOSED_POSITIONS_COPY.rowDetail, {
                    name: position.displayName,
                  })}
                  aria-haspopup="dialog"
                  onClick={() => setSelectedId(position.instrumentId)}
                >
                  <InstrumentIconTile
                    instrumentId={position.instrumentId}
                    hasIcon={position.hasIcon}
                  >
                    <span className="holdings-asset-tile k-mono" aria-hidden="true">
                      {position.displayName.slice(0, TILE_LETTERS)}
                    </span>
                  </InstrumentIconTile>
                  <span className="pos-mrow-identity">
                    <span
                      data-testid="closed-position-display-name"
                      className="holdings-asset-name"
                    >
                      {position.displayName}
                    </span>
                    <span className="pos-mrow-sub">
                      <span data-testid="closed-position-kind">
                        {assetClassLabel(position.kind)}
                      </span>
                      {date !== undefined && (
                        <span className="k-num" data-testid="closed-position-closed-on">
                          {fill(CLOSED_POSITIONS_COPY.closedOn, { date })}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="pos-mrow-figures">
                    <span
                      data-testid="closed-position-realized"
                      data-sign={sign}
                      className="pos-mrow-value closed-realized-total"
                    >
                      <span
                        data-testid="closed-position-result-label"
                        className="k-visually-hidden"
                      >
                        {closedPositionResultLabel(sign)}
                      </span>
                      <Figure
                        value={position.totalRealizedGainBase}
                        scale={resolveMinorUnit(position.totalRealizedGainBase.currency)}
                        showProvenance={false}
                      />
                    </span>
                    <span data-testid="closed-position-return-percentage" className="pos-mrow-pl">
                      {returnText === undefined ? (
                        <span className="k-num">—</span>
                      ) : (
                        <DeltaValue text={returnText} sign={sign} size="sm" />
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Result count only — no page control: this read is not paginated server-side. */}
      <p className="pos-count" data-testid="closed-positions-card-list-count">
        {fill(
          closedPositions.length === 1
            ? CLOSED_POSITIONS_COPY.countOne
            : CLOSED_POSITIONS_COPY.countMany,
          { count: String(closedPositions.length) },
        )}
      </p>

      {shown !== undefined && (
        <ClosedPositionSheet
          position={shown}
          open={selected !== undefined}
          onClose={() => setSelectedId(undefined)}
          portfolioNameById={portfolioNameById}
        />
      )}
    </div>
  );
}

function ClosedPositionSheet({
  position,
  open,
  onClose,
  portfolioNameById,
}: {
  readonly position: ClosedPositionResponse;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly portfolioNameById: ReadonlyMap<string, string> | undefined;
}) {
  const sign = deltaSign(position.totalRealizedGainBase.amount);
  const returnText = closedPositionReturnPercentageText(
    position.totalRealizedGainBase.amount,
    position.totalDisposedCostBasisBase.amount,
  );
  const date = closedOn(position);
  const identity = [
    assetClassLabel(position.kind),
    position.currency,
    date === undefined ? undefined : fill(CLOSED_POSITIONS_COPY.closedOn, { date }),
  ]
    .filter((part): part is string => part !== undefined)
    .join(" · ");

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="drawer"
      title={position.displayName}
      description={identity}
      closeLabel={CLOSED_POSITIONS_COPY.detailClose}
      testId="closed-position-detail"
    >
      <div className="pos-sheet">
        <div className="pos-panel-price">
          <span className="micro-label" data-testid="closed-position-detail-label">
            {closedPositionResultLabel(sign)}
          </span>
          <span className="pos-panel-price-line">
            <span
              className="pos-panel-price-value closed-realized-total"
              data-sign={sign}
              data-testid="closed-position-detail-realized"
            >
              <Figure
                value={position.totalRealizedGainBase}
                scale={resolveMinorUnit(position.totalRealizedGainBase.currency)}
              />
            </span>
            {returnText !== undefined && (
              <DeltaValue text={returnText} sign={sign} size="sm" chip />
            )}
          </span>
        </div>

        <dl className="pos-panel-facts">
          <div>
            <dt>{CLOSED_POSITIONS_COPY.columnDisposedCostBasis}</dt>
            <dd data-testid="closed-position-disposed-cost-basis">
              <Figure
                value={position.totalDisposedCostBasisBase}
                scale={resolveMinorUnit(position.totalDisposedCostBasisBase.currency)}
                showProvenance={false}
              />
            </dd>
          </div>
          <div>
            <dt>{CLOSED_POSITIONS_COPY.columnRealizedNative}</dt>
            <dd data-testid="closed-position-realized-native">
              <Figure
                value={position.totalRealizedGainNative}
                scale={resolveMinorUnit(position.totalRealizedGainNative.currency)}
                showProvenance={false}
              />
            </dd>
          </div>
          <div>
            <dt>{CLOSED_POSITIONS_COPY.columnFxComponent}</dt>
            <dd data-testid="closed-position-fx-component">
              <Figure
                value={position.totalFxComponentBase}
                scale={resolveMinorUnit(position.totalFxComponentBase.currency)}
                showProvenance={false}
              />
            </dd>
          </div>
        </dl>

        <div className="pos-sheet-section">
          <span className="micro-label">
            {CLOSED_POSITIONS_COPY.saleLotsTitle} ({position.realizedGains.length})
          </span>
          <ClosedPositionSaleLots
            gains={position.realizedGains}
            displayName={position.displayName}
            portfolioNameById={portfolioNameById}
          />
        </div>

        <div className="pos-panel-actions pos-panel-actions-pair">
          <Link
            to="/instruments/$instrumentId"
            params={{ instrumentId: position.instrumentId }}
            data-testid="closed-position-open-instrument"
            className="k-btn k-btn-primary k-btn-md"
          >
            {CLOSED_POSITIONS_COPY.openInstrument}
            <Icon name="arrow-right" size="sm" />
          </Link>
          <Link
            to="/activity"
            search={{ instrument: position.instrumentId }}
            data-testid="closed-position-open-transactions"
            className="k-btn k-btn-secondary k-btn-md"
          >
            {CLOSED_POSITIONS_COPY.openTransactions}
          </Link>
        </div>
      </div>
    </Dialog>
  );
}
