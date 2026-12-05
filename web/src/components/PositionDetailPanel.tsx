import { Link } from "@tanstack/react-router";
import type { DividendInstrumentRow, HoldingResponse } from "../lib/api-client.js";
import { assetClassLabel } from "../lib/asset-class.js";
import { HOLDINGS_COPY } from "../lib/copy/holdings.js";
import { resolveMinorUnit } from "../lib/currency-scale.js";
import {
  dayChangePercentageText,
  dividendsReceivedText,
  needsManualPriceEntry,
  summarizeRealizedGains,
  unrealizedGainLossPercentageText,
} from "../lib/positions.js";
import { toAutomatedFigure } from "../lib/synthetic-figure.js";
import { Figure } from "./Figure.js";
import { InstrumentIconTile } from "./InstrumentIconTile.js";
import {
  Button,
  DeltaValue,
  deltaSign,
  Dialog,
  GlossaryHint,
  Icon,
  IconButton,
} from "./ui/index.js";

/**
 * `PositionDetailPanel.tsx` — one open line, in full, beside the Positions
 * table: what `PositionsTable.tsx`'s light row leaves out (quantity, average
 * price, current price, cost) and everything that can be done with the line.
 *
 * It states only what the holdings read already carries — no request is made
 * when a line is opened, so the panel is instant and the screen's request set
 * does not grow with it. The price history stays on the instrument's own
 * screen, one press away.
 *
 * On a phone the same content rises from the bottom of the screen instead
 * (`PositionDetailSheet`, the kit's drawer — a modal, so it owns focus, the
 * scrim and Escape); beside the table it is an `<aside>` that leaves the list
 * usable.
 *
 * The slide in and out is the route's (`HoldingsRoute.tsx` keeps the panel
 * mounted while it leaves, and tells it so through `closing`); the motion
 * itself is CSS on the duration tokens, which are 0 ms under
 * `prefers-reduced-motion`.
 */

export interface PositionDetailPanelProps {
  readonly holding: HoldingResponse;
  /** The line's share, from the route's single allocation. */
  readonly percentageText: string | undefined;
  /** This instrument's row of the dividends summary, with the summary's currency. */
  readonly dividends: DividendInstrumentRow | undefined;
  readonly dividendsCurrency: string | undefined;
  /** `true` while the panel slides out — it is still mounted, no longer interactive. */
  readonly closing: boolean;
  readonly onClose: () => void;
  readonly onAddTransaction: (holding: HoldingResponse) => void;
  readonly onEnterPrice: (holding: HoldingResponse) => void;
}

const TILE_LETTERS = 3;

function identityOf(holding: HoldingResponse): string {
  return [holding.symbol, assetClassLabel(holding.kind), holding.currency]
    .filter((part): part is string => part !== null)
    .join(" · ");
}

type PositionDetailBodyProps = Pick<
  PositionDetailPanelProps,
  | "holding"
  | "percentageText"
  | "dividends"
  | "dividendsCurrency"
  | "onAddTransaction"
  | "onEnterPrice"
>;

/** The price, the facts and the actions — what the panel and the sheet share. */
function PositionDetailBody({
  holding,
  percentageText,
  dividends,
  dividendsCurrency,
  onAddTransaction,
  onEnterPrice,
}: PositionDetailBodyProps) {
  const dayPercentText = dayChangePercentageText(holding.dayChangePercent);
  const daySign = holding.dayChange === undefined ? undefined : deltaSign(holding.dayChange.amount);
  const unrealizedPercentText = unrealizedGainLossPercentageText(
    holding.unrealizedGainLoss.amount,
    holding.costBasis.amount,
  );
  const realized = summarizeRealizedGains(holding.realizedGains);
  const paid =
    dividends !== undefined && dividends.paymentCount > 0 && dividendsCurrency !== undefined
      ? dividends
      : undefined;

  return (
    <>
      <div className="pos-panel-price">
        <span className="micro-label">{HOLDINGS_COPY.detailCurrentPrice}</span>
        <span className="pos-panel-price-line">
          <span className="pos-panel-price-value" data-testid="position-detail-price">
            <Figure
              value={holding.currentPrice}
              scale={resolveMinorUnit(holding.currentPrice.currency)}
            />
          </span>
          {dayPercentText !== undefined && daySign !== undefined && (
            <DeltaValue text={dayPercentText} sign={daySign} size="sm" chip />
          )}
        </span>
      </div>

      <dl className="pos-panel-facts">
        <div>
          <dt>{HOLDINGS_COPY.cardQuantity}</dt>
          <dd data-testid="position-detail-quantity">
            <Figure
              value={toAutomatedFigure(holding.quantity, holding.currency, ["AUTOMATED"])}
              kind="quantity"
              showProvenance={false}
            />
          </dd>
        </div>
        <div>
          <dt>
            {HOLDINGS_COPY.cardAveragePrice} <GlossaryHint term="pmp" />
          </dt>
          <dd data-testid="position-detail-pmp">
            <Figure
              value={holding.pmp}
              scale={resolveMinorUnit(holding.pmp.currency)}
              showProvenance={false}
            />
          </dd>
        </div>
        <div>
          <dt>{HOLDINGS_COPY.costBasis}</dt>
          <dd data-testid="position-detail-cost">
            <Figure
              value={holding.costBasis}
              scale={resolveMinorUnit(holding.costBasis.currency)}
              showProvenance={false}
            />
          </dd>
        </div>
        <div>
          <dt>{HOLDINGS_COPY.detailValue}</dt>
          <dd data-testid="position-detail-value">
            <Figure
              value={holding.currentValue}
              scale={resolveMinorUnit(holding.currentValue.currency)}
              showProvenance={false}
            />
          </dd>
        </div>
        <div>
          <dt>{HOLDINGS_COPY.detailWeight}</dt>
          <dd className="k-num" data-testid="position-detail-weight">
            {percentageText ?? "—"}
          </dd>
        </div>
        <div>
          <dt>
            {HOLDINGS_COPY.unrealized} <GlossaryHint term="unrealized" />
          </dt>
          <dd data-testid="position-detail-unrealized">
            <Figure
              value={holding.unrealizedGainLoss}
              scale={resolveMinorUnit(holding.unrealizedGainLoss.currency)}
              showProvenance={false}
            />
            {unrealizedPercentText !== undefined && (
              <DeltaValue
                text={unrealizedPercentText}
                sign={deltaSign(holding.unrealizedGainLoss.amount)}
                size="sm"
              />
            )}
          </dd>
        </div>
        <div>
          <dt>
            {HOLDINGS_COPY.detailRealized} <GlossaryHint term="realized" />
          </dt>
          <dd data-testid="position-detail-realized">
            {realized === undefined ? (
              <span className="k-num pos-absent">—</span>
            ) : (
              <DeltaValue
                text={realized.totalText}
                sign={deltaSign(realized.totalAmount)}
                size="sm"
              />
            )}
          </dd>
        </div>
        <div>
          <dt>{HOLDINGS_COPY.dividendsReceived}</dt>
          <dd className="k-num" data-testid="position-detail-dividends">
            {paid === undefined || dividendsCurrency === undefined ? (
              <span className="pos-absent">—</span>
            ) : (
              dividendsReceivedText(paid.grossBase, dividendsCurrency)
            )}
          </dd>
        </div>
      </dl>

      <div className="pos-panel-actions">
        <Link
          to="/instruments/$instrumentId"
          params={{ instrumentId: holding.instrumentId }}
          data-testid="holding-open-instrument"
          className="k-btn k-btn-primary k-btn-md"
        >
          {HOLDINGS_COPY.detailOpenInstrument}
          <Icon name="arrow-right" size="sm" />
        </Link>
        <Link
          to="/activity"
          search={{ instrument: holding.instrumentId }}
          data-testid="holding-menu-transactions"
          className="k-btn k-btn-secondary k-btn-md"
        >
          {HOLDINGS_COPY.detailTransactions}
        </Link>
        <Button
          variant="secondary"
          iconLeft="plus"
          data-testid="holding-menu-add-transaction"
          onClick={() => onAddTransaction(holding)}
        >
          {HOLDINGS_COPY.detailAddTransaction}
        </Button>
        {needsManualPriceEntry(holding.currentPrice) && (
          <Button
            variant="secondary"
            iconLeft="pencil"
            data-testid="holding-enter-price"
            onClick={() => onEnterPrice(holding)}
          >
            {HOLDINGS_COPY.enterPrice}
          </Button>
        )}
      </div>
    </>
  );
}

export function PositionDetailPanel({ closing, onClose, ...body }: PositionDetailPanelProps) {
  const { holding } = body;
  return (
    <aside
      className="k-card k-card-default pos-panel"
      data-testid="position-detail"
      data-state={closing ? "closing" : "open"}
      aria-label={HOLDINGS_COPY.detailPanel}
      inert={closing}
    >
      <header className="pos-panel-head">
        <span className="holdings-asset">
          <InstrumentIconTile instrumentId={holding.instrumentId} hasIcon={holding.hasIcon}>
            <span className="holdings-asset-tile k-mono" aria-hidden="true">
              {(holding.symbol ?? holding.displayName).slice(0, TILE_LETTERS)}
            </span>
          </InstrumentIconTile>
          <span className="holdings-asset-identity">
            <h2 className="pos-panel-name" data-testid="position-detail-name">
              {holding.displayName}
            </h2>
            <span className="holdings-asset-sub">{identityOf(holding)}</span>
          </span>
        </span>
        <IconButton
          icon="x"
          label={HOLDINGS_COPY.detailClose}
          data-testid="position-detail-close"
          onClick={onClose}
        />
      </header>

      <PositionDetailBody {...body} />
    </aside>
  );
}

export interface PositionDetailSheetProps extends Omit<PositionDetailPanelProps, "closing"> {
  /** `false` while the sheet slides away — the line is kept so its content does not blank. */
  readonly open: boolean;
}

export function PositionDetailSheet({ open, onClose, ...body }: PositionDetailSheetProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="drawer"
      title={body.holding.displayName}
      description={identityOf(body.holding)}
      closeLabel={HOLDINGS_COPY.detailClose}
      testId="position-detail"
    >
      <div className="pos-sheet">
        <PositionDetailBody {...body} />
      </div>
    </Dialog>
  );
}
