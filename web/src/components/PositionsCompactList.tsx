import { useMemo, useState } from "react";
import type { AllocationResult, AllocationRowResult } from "../lib/allocation.js";
import type { CashBlockResponse, HoldingResponse } from "../lib/api-client.js";
import { CASH_CLASS } from "../lib/asset-class.js";
import { cashFigure, unconvertedText } from "../lib/cash-position.js";
import { CASH_COPY } from "../lib/copy/cash.js";
import { fill } from "../lib/copy/fill.js";
import { HOLDINGS_COPY } from "../lib/copy/holdings.js";
import { PORTFOLIO_COPY } from "../lib/copy/portfolios.js";
import { resolveMinorUnit } from "../lib/currency-scale.js";
import {
  DEFAULT_HOLDING_SORT,
  isHoldingSortKey,
  nextHoldingSort,
  positionRowId,
  positionRows,
  type HoldingSortState,
  type PositionRow,
} from "../lib/holding-sort.js";
import { buildPositionList, type PositionGroup } from "../lib/position-groups.js";
import { dayChangePercentageText, unrealizedGainLossPercentageText } from "../lib/positions.js";
import { Figure } from "./Figure.js";
import { InstrumentIconTile } from "./InstrumentIconTile.js";
import { POSITION_SORT_COLUMNS, PositionGroupHeader } from "./PositionsTable.js";
import { Badge, Button, DeltaValue, deltaSign, Select } from "./ui/index.js";

/**
 * `PositionsCompactList.tsx` — the Positions screen's open lines on a phone:
 * the same groups as `PositionsTable.tsx` (one card per asset class, from the
 * same `position-groups.ts` list and the route's one allocation), each line
 * cut down to two rows of text — its name, weight and day on the left, its
 * value and latent result on the right.
 *
 * Everything else a line has — quantity, average price, cost, realised,
 * dividends, the actions — is one press away: a line is a button that opens
 * the detail sheet (`PositionDetailPanel.tsx`'s `PositionDetailSheet`). So a
 * screenful shows several lines where the former cards showed one or two.
 *
 * Not virtualised: a line is a few nodes, and the list is the page's own
 * scroll.
 */

const TILE_LETTERS = 3;

const SORT_OPTIONS = POSITION_SORT_COLUMNS.map((column) => ({
  value: column.key,
  label: column.label,
}));

function rowMap(rows: readonly AllocationRowResult[]): Map<string, AllocationRowResult> {
  return new Map(rows.map((row) => [row.instrumentId, row]));
}

interface Section {
  readonly group: PositionGroup;
  readonly rows: PositionRow[];
}

export interface PositionsCompactListProps {
  readonly holdings: readonly HoldingResponse[];
  /** The route's single `computeAllocation` result — read, never recomputed. */
  readonly allocation: AllocationResult;
  readonly cash?: CashBlockResponse | undefined;
  /** The instrument whose detail sheet is open, if any. */
  readonly selectedId?: string | undefined;
  readonly onSelect: (holding: HoldingResponse) => void;
}

function CashLine({
  cash,
  percentageText,
}: {
  readonly cash: CashBlockResponse;
  readonly percentageText: string | undefined;
}) {
  const note = unconvertedText(cash);
  const value = cashFigure(cash);
  return (
    <li data-testid="holding-card" data-kind={CASH_CLASS} className="pos-mrow">
      <span className="holdings-asset-tile k-mono" aria-hidden="true">
        {CASH_COPY.label.slice(0, TILE_LETTERS)}
      </span>
      <span className="pos-mrow-identity">
        <span data-testid="holding-display-name" className="holdings-asset-name">
          {CASH_COPY.label}
        </span>
        <span className="pos-mrow-sub">
          <span data-testid="holding-allocation-percentage" className="k-num">
            {percentageText ?? "—"}
          </span>
          <span className="k-mono">{cash.currency}</span>
          {cash.isNegative && (
            <Badge tone="loss" data-testid="cash-row-overdrawn">
              {PORTFOLIO_COPY.cashOverdrawnBadge}
            </Badge>
          )}
        </span>
        {note !== undefined && (
          <span data-testid="cash-row-unconverted" className="holdings-asset-sub">
            {note}
          </span>
        )}
      </span>
      <span className="pos-mrow-figures">
        <span data-testid="holding-current-value" className="pos-mrow-value">
          <Figure value={value} scale={resolveMinorUnit(value.currency)} showProvenance={false} />
        </span>
      </span>
    </li>
  );
}

export function PositionsCompactList({
  holdings,
  allocation,
  cash,
  selectedId,
  onSelect,
}: PositionsCompactListProps) {
  const [sort, setSort] = useState<HoldingSortState>(DEFAULT_HOLDING_SORT);
  const allocationById = useMemo(() => rowMap(allocation.rows), [allocation.rows]);

  const sections = useMemo(() => {
    const out: Section[] = [];
    for (const item of buildPositionList(positionRows(holdings, cash), sort, allocationById)) {
      if (item.type === "group") out.push({ group: item.group, rows: [] });
      else out.at(-1)?.rows.push(item.row);
    }
    return out;
  }, [holdings, cash, sort, allocationById]);
  const ascending = sort.direction === "asc";

  return (
    <div data-testid="holdings-card-list" className="pos-mlist">
      <div className="holdings-cards-sort" data-testid="holdings-card-sort">
        <Select
          label={HOLDINGS_COPY.cardSortBy}
          size="sm"
          data-testid="holdings-card-sort-key"
          value={sort.key}
          onChange={(event) => {
            const key = event.target.value;
            if (isHoldingSortKey(key)) setSort((current) => nextHoldingSort(current, key));
          }}
          options={SORT_OPTIONS}
        />
        <Button
          variant="secondary"
          size="sm"
          iconLeft={ascending ? "chevron-up" : "chevron-down"}
          aria-pressed={ascending}
          data-testid="holdings-card-sort-direction"
          onClick={() => setSort((current) => nextHoldingSort(current, current.key))}
        >
          {ascending ? HOLDINGS_COPY.cardSortAscending : HOLDINGS_COPY.cardSortDescending}
        </Button>
      </div>

      {sections.map(({ group, rows }) => (
        <section key={group.kind} className="pos-mgroup">
          <PositionGroupHeader group={group} />
          <ul className="pos-mrows">
            {rows.map((row) => {
              if (row.type === "cash") {
                return (
                  <CashLine
                    key={positionRowId(row)}
                    cash={row.cash}
                    percentageText={allocationById.get(positionRowId(row))?.percentageText}
                  />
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

              return (
                <li key={holding.instrumentId} data-testid="holding-card" data-kind={holding.kind}>
                  <button
                    type="button"
                    className="pos-mrow pos-mrow-button"
                    data-testid="holding-row-detail"
                    data-selected={selected ? "true" : undefined}
                    aria-label={fill(HOLDINGS_COPY.rowDetail, { name: holding.displayName })}
                    aria-haspopup="dialog"
                    onClick={() => onSelect(holding)}
                  >
                    <InstrumentIconTile
                      instrumentId={holding.instrumentId}
                      hasIcon={holding.hasIcon}
                    >
                      <span className="holdings-asset-tile k-mono" aria-hidden="true">
                        {(holding.symbol ?? holding.displayName).slice(0, TILE_LETTERS)}
                      </span>
                    </InstrumentIconTile>
                    <span className="pos-mrow-identity">
                      <span data-testid="holding-display-name" className="holdings-asset-name">
                        {holding.displayName}
                      </span>
                      <span className="pos-mrow-sub">
                        <span data-testid="holding-allocation-percentage" className="k-num">
                          {percentageText ?? "—"}
                        </span>
                        {dayPercentText !== undefined && daySign !== undefined && (
                          <span data-testid="holding-day-change-percentage">
                            <DeltaValue text={dayPercentText} sign={daySign} size="sm" />
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="pos-mrow-figures">
                      <span data-testid="holding-current-value" className="pos-mrow-value">
                        <Figure
                          value={holding.currentValue}
                          scale={resolveMinorUnit(holding.currentValue.currency)}
                          showProvenance={false}
                        />
                      </span>
                      <span data-testid="holding-unrealized-gain-loss" className="pos-mrow-pl">
                        <Figure
                          value={holding.unrealizedGainLoss}
                          scale={resolveMinorUnit(holding.unrealizedGainLoss.currency)}
                          showProvenance={false}
                        />
                        {unrealizedPercentText !== undefined && (
                          <span data-testid="holding-unrealized-gain-loss-percentage">
                            <DeltaValue
                              text={unrealizedPercentText}
                              sign={deltaSign(holding.unrealizedGainLoss.amount)}
                              size="sm"
                            />
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <p className="pos-count" data-testid="holdings-card-list-count">
        {fill(holdings.length === 1 ? HOLDINGS_COPY.countOne : HOLDINGS_COPY.countMany, {
          count: String(holdings.length),
        })}
      </p>
    </div>
  );
}
