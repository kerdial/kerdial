import { useMemo, useRef, useState } from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import type { AllocationResult, AllocationRowResult } from "../lib/allocation.js";
import type { CashBlockResponse, HoldingResponse } from "../lib/api-client.js";
import { CASH_CLASS, assetClassColor, assetClassLabel } from "../lib/asset-class.js";
import { cashFigure, unconvertedText } from "../lib/cash-position.js";
import { CASH_COPY } from "../lib/copy/cash.js";
import { fill } from "../lib/copy/fill.js";
import { HOLDINGS_COPY } from "../lib/copy/holdings.js";
import { PORTFOLIO_COPY } from "../lib/copy/portfolios.js";
import { resolveMinorUnit } from "../lib/currency-scale.js";
import type { DividendsByInstrument } from "../hooks/use-dividends-by-instrument.js";
import {
  DEFAULT_HOLDING_SORT,
  nextHoldingSort,
  positionRowId,
  positionRows,
  type HoldingSortKey,
  type HoldingSortState,
} from "../lib/holding-sort.js";
import { buildPositionList, type PositionGroup } from "../lib/position-groups.js";
import {
  dayChangePercentageText,
  dividendsReceivedText,
  summarizeRealizedGains,
  unrealizedGainLossPercentageText,
} from "../lib/positions.js";
import { toAutomatedFigure } from "../lib/synthetic-figure.js";
import { ariaSortFor } from "../lib/table-sort.js";
import { Figure } from "./Figure.js";
import { InstrumentIconTile } from "./InstrumentIconTile.js";
import { Badge, DeltaValue, deltaSign, GlossaryHint, SortableHeader } from "./ui/index.js";

/**
 * `PositionsTable.tsx` — the Positions screen's open lines on desktop, rangées
 * par classe d'actif: one card per class (its weight, its value), and under it
 * a deliberately light row — what the line weighs, what it is worth, and the
 * four ways it has paid: today, latent, already realised, dividends.
 *
 * ## What left the row, and where it went
 *
 * Quantity, average price, current price, cost and the row actions are no
 * longer columns. A row is a single button: pressing it opens the line's
 * detail panel beside the table (`PositionDetailPanel.tsx`), which carries
 * all of them. `HoldingsTable.tsx` — the dense table — is unchanged and still
 * what a single portfolio's screen mounts.
 *
 * ## One apportionment, still
 *
 * Like `HoldingsTable`, this reads the route's one `computeAllocation` result
 * and never calls it. Group shares are sums of that result's `units`
 * (`position-groups.ts`).
 *
 * ## Virtualised as a flat list
 *
 * Window-virtualised for the reason `HoldingsTable` is: a long list must not
 * mount every row. Group headers and rows are items of one flat list, so the
 * cards are drawn by the items themselves — a header carries the card's top
 * corners, a group's last row its bottom ones.
 */

/**
 * The sortable columns, in render order — also the phone list's sort choices
 * (`PositionsCompactList.tsx`). The keys and the comparator are
 * `holding-sort.ts`'s — the model the dense table and the cards share — and
 * only the labels are this table's own: its columns are narrower, and « Var.
 * jour » or « Alloc. » beside a help glyph did not fit their headers.
 */
export const POSITION_SORT_COLUMNS: readonly {
  readonly key: HoldingSortKey;
  readonly label: string;
  readonly numeric: boolean;
}[] = [
  { key: "name", label: HOLDINGS_COPY.columnAsset, numeric: false },
  { key: "allocation", label: HOLDINGS_COPY.detailWeight, numeric: true },
  { key: "value", label: HOLDINGS_COPY.detailValue, numeric: true },
  { key: "dayChange", label: HOLDINGS_COPY.columnDay, numeric: true },
  { key: "unrealized", label: HOLDINGS_COPY.unrealized, numeric: true },
];

const ESTIMATED_ROW_HEIGHT_PX = 56;
const TILE_LETTERS = 3;

function rowMap(rows: readonly AllocationRowResult[]): Map<string, AllocationRowResult> {
  return new Map(rows.map((row) => [row.instrumentId, row]));
}

export interface PositionsTableProps {
  readonly holdings: readonly HoldingResponse[];
  /** The route's single `computeAllocation` result — read, never recomputed. */
  readonly allocation: AllocationResult;
  readonly cash?: CashBlockResponse | undefined;
  readonly dividends?: DividendsByInstrument | undefined;
  /** The instrument whose detail panel is open, if any. */
  readonly selectedId?: string | undefined;
  /** Pressing a row: the route opens that line's panel, or closes it when it is the open one. */
  readonly onSelect: (holding: HoldingResponse) => void;
}

export function PositionGroupHeader({ group }: { readonly group: PositionGroup }) {
  return (
    <div className="pos-group-head" data-testid="positions-group" data-kind={group.kind}>
      <span
        className="pos-group-dot"
        style={{ background: assetClassColor(group.kind) }}
        aria-hidden="true"
      />
      <h2 className="pos-group-title">{assetClassLabel(group.kind)}</h2>
      <span className="pos-group-count">
        {fill(group.count === 1 ? HOLDINGS_COPY.groupLinesOne : HOLDINGS_COPY.groupLinesMany, {
          count: String(group.count),
        })}
      </span>
      <span className="pos-group-bar" aria-hidden="true">
        {group.barPercent !== undefined && (
          <span
            style={{
              width: `${String(group.barPercent)}%`,
              background: assetClassColor(group.kind),
            }}
          />
        )}
      </span>
      <span className="pos-group-share k-num" data-testid="positions-group-share">
        {group.percentageText ?? "—"}
      </span>
      {group.value !== undefined && (
        <span className="pos-group-value" data-testid="positions-group-value">
          <Figure
            value={toAutomatedFigure(group.value.amount, group.value.currency)}
            scale={resolveMinorUnit(group.value.currency)}
            showProvenance={false}
          />
        </span>
      )}
    </div>
  );
}

function CashRow({
  cash,
  percentageText,
}: {
  readonly cash: CashBlockResponse;
  readonly percentageText: string | undefined;
}) {
  const note = unconvertedText(cash);
  const value = cashFigure(cash);
  return (
    <div className="pos-grid pos-row-main" data-kind={CASH_CLASS}>
      <span data-testid="holding-instrument" className="holdings-asset">
        <span className="holdings-asset-tile k-mono" aria-hidden="true">
          {CASH_COPY.label.slice(0, TILE_LETTERS)}
        </span>
        <span className="holdings-asset-identity">
          <span data-testid="holding-display-name" className="holdings-asset-name">
            {CASH_COPY.label}
          </span>
          <span className="holdings-asset-sub k-mono">{cash.currency}</span>
          {cash.isNegative && (
            <Badge tone="loss" data-testid="cash-row-overdrawn">
              {PORTFOLIO_COPY.cashOverdrawnBadge}
            </Badge>
          )}
          {note !== undefined && (
            <span data-testid="cash-row-unconverted" className="holdings-asset-sub">
              {note}
            </span>
          )}
        </span>
      </span>
      <span data-testid="holding-allocation-percentage" className="holdings-cell-num k-num">
        {percentageText ?? "—"}
      </span>
      <span data-testid="holding-current-value" className="holdings-cell-num holdings-cell-strong">
        <Figure value={value} scale={resolveMinorUnit(value.currency)} showProvenance={false} />
      </span>
      <span className="holdings-cell-num k-num">—</span>
      <span className="holdings-cell-num k-num">—</span>
      <span className="holdings-cell-num k-num">—</span>
      <span className="holdings-cell-num k-num">—</span>
    </div>
  );
}

export function PositionsTable({
  holdings,
  allocation,
  cash,
  dividends,
  selectedId,
  onSelect,
}: PositionsTableProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [sort, setSort] = useState<HoldingSortState>(DEFAULT_HOLDING_SORT);
  const allocationById = useMemo(() => rowMap(allocation.rows), [allocation.rows]);

  const items = useMemo(
    () => buildPositionList(positionRows(holdings, cash), sort, allocationById),
    [holdings, cash, sort, allocationById],
  );

  const virtualizer = useWindowVirtualizer({
    count: items.length,
    estimateSize: () => ESTIMATED_ROW_HEIGHT_PX,
    overscan: 6,
    scrollMargin: scrollRef.current?.offsetTop ?? 0,
  });

  return (
    <div data-testid="holdings-table" className="pos-table">
      <div role="row" data-testid="holdings-table-header" className="pos-grid pos-head">
        {POSITION_SORT_COLUMNS.map((column) => (
          <span
            key={column.key}
            role="columnheader"
            aria-sort={ariaSortFor(sort, column.key)}
            className={column.numeric ? "holdings-cell-num" : undefined}
          >
            <SortableHeader
              label={column.label}
              sortKey={column.key}
              state={sort}
              onToggle={(key) => {
                setSort((current) => nextHoldingSort(current, key));
              }}
              numeric={column.numeric}
              testId={`holdings-sort-${column.key}`}
            />
            {column.key === "unrealized" && <GlossaryHint term="unrealized" />}
          </span>
        ))}
        <span role="columnheader" className="holdings-cell-num">
          {HOLDINGS_COPY.columnRealized} <GlossaryHint term="realized" />
        </span>
        <span role="columnheader" className="holdings-cell-num">
          {HOLDINGS_COPY.columnDividends}
        </span>
      </div>

      <div ref={scrollRef} data-testid="holdings-table-scroll" className="pos-scroll">
        <div className="holdings-canvas" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((virtualItem) => {
            const item = items[virtualItem.index];
            if (item === undefined) return null;
            const style = {
              transform: `translateY(${String(virtualItem.start - virtualizer.options.scrollMargin)}px)`,
            };

            if (item.type === "group") {
              return (
                <div
                  key={`group-${item.group.kind}`}
                  data-index={virtualItem.index}
                  ref={virtualizer.measureElement}
                  className="pos-item pos-item-group"
                  data-first={item.first ? "true" : undefined}
                  style={style}
                >
                  <PositionGroupHeader group={item.group} />
                </div>
              );
            }

            const row = item.row;
            if (row.type === "cash") {
              return (
                <div
                  key={positionRowId(row)}
                  data-index={virtualItem.index}
                  ref={virtualizer.measureElement}
                  data-testid="holdings-table-row"
                  className="pos-item pos-item-row"
                  data-last={item.last ? "true" : undefined}
                  style={style}
                >
                  <CashRow
                    cash={row.cash}
                    percentageText={allocationById.get(positionRowId(row))?.percentageText}
                  />
                </div>
              );
            }

            const holding = row.holding;
            const selected = holding.instrumentId === selectedId;
            const percentageText = allocationById.get(holding.instrumentId)?.percentageText;
            const unrealizedPercentText = unrealizedGainLossPercentageText(
              holding.unrealizedGainLoss.amount,
              holding.costBasis.amount,
            );
            const dayPercentText = dayChangePercentageText(holding.dayChangePercent);
            const daySign =
              holding.dayChange === undefined ? undefined : deltaSign(holding.dayChange.amount);
            const realized = summarizeRealizedGains(holding.realizedGains);
            const paid = dividends?.byInstrument.get(holding.instrumentId);

            return (
              <div
                key={holding.instrumentId}
                data-index={virtualItem.index}
                ref={virtualizer.measureElement}
                data-testid="holdings-table-row"
                className="pos-item pos-item-row"
                data-last={item.last ? "true" : undefined}
                data-selected={selected ? "true" : undefined}
                style={style}
              >
                <button
                  type="button"
                  className="pos-grid pos-row-main pos-row-button"
                  data-testid="holding-row-detail"
                  aria-label={fill(HOLDINGS_COPY.rowDetail, { name: holding.displayName })}
                  aria-pressed={selected}
                  onClick={() => onSelect(holding)}
                >
                  <span data-testid="holding-instrument" className="holdings-asset">
                    <InstrumentIconTile
                      instrumentId={holding.instrumentId}
                      hasIcon={holding.hasIcon}
                    >
                      <span className="holdings-asset-tile k-mono" aria-hidden="true">
                        {(holding.symbol ?? holding.displayName).slice(0, TILE_LETTERS)}
                      </span>
                    </InstrumentIconTile>
                    <span className="holdings-asset-identity">
                      <span data-testid="holding-display-name" className="holdings-asset-name">
                        {holding.displayName}
                      </span>
                      <span className="holdings-asset-sub k-mono">
                        {holding.symbol ?? holding.currency}
                      </span>
                    </span>
                  </span>
                  <span
                    data-testid="holding-allocation-percentage"
                    className="holdings-cell-num k-num"
                  >
                    {percentageText ?? "—"}
                  </span>
                  <span
                    data-testid="holding-current-value"
                    className="holdings-cell-num holdings-cell-strong"
                  >
                    <Figure
                      value={holding.currentValue}
                      scale={resolveMinorUnit(holding.currentValue.currency)}
                      showProvenance={false}
                    />
                  </span>
                  <span data-testid="holding-day-change-percentage" className="holdings-cell-num">
                    {dayPercentText === undefined || daySign === undefined ? (
                      <span className="k-num">—</span>
                    ) : (
                      <DeltaValue text={dayPercentText} sign={daySign} size="sm" chip />
                    )}
                  </span>
                  <span data-testid="holding-unrealized-gain-loss" className="holdings-pl">
                    <Figure
                      value={holding.unrealizedGainLoss}
                      scale={resolveMinorUnit(holding.unrealizedGainLoss.currency)}
                      showProvenance={false}
                    />
                    <span data-testid="holding-unrealized-gain-loss-percentage">
                      {unrealizedPercentText === undefined ? (
                        <span className="k-num">—</span>
                      ) : (
                        <DeltaValue
                          text={unrealizedPercentText}
                          sign={deltaSign(holding.unrealizedGainLoss.amount)}
                          size="sm"
                        />
                      )}
                    </span>
                  </span>
                  <span data-testid="holding-realized" className="holdings-cell-num">
                    {realized === undefined ? (
                      <span className="k-num pos-absent">—</span>
                    ) : (
                      <DeltaValue
                        text={realized.totalText}
                        sign={deltaSign(realized.totalAmount)}
                        size="sm"
                      />
                    )}
                  </span>
                  <span data-testid="holding-dividends" className="holdings-cell-num k-num">
                    {paid === undefined || paid.paymentCount === 0 || dividends === undefined ? (
                      <span className="pos-absent">—</span>
                    ) : (
                      dividendsReceivedText(paid.grossBase, dividends.currency)
                    )}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <p className="pos-count" data-testid="holdings-table-count">
        {fill(holdings.length === 1 ? HOLDINGS_COPY.countOne : HOLDINGS_COPY.countMany, {
          count: String(holdings.length),
        })}
      </p>
    </div>
  );
}
