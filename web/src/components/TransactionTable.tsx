import type { TransactionResponse } from "../lib/api-client.js";
import { ACTIVITY_COPY } from "../lib/copy/activity.js";
import { formatIsoDateFr } from "../lib/history-status-copy.js";
import { resolveInstrumentName } from "../lib/instrument-names.js";
import {
  transactionKindColor,
  transactionKindLabel,
  transactionKindTone,
} from "../lib/transaction-kind.js";
import { LedgerAmount } from "./LedgerAmount.js";
import { parseDecimalString, toDecimalString } from "@kerdial/core-decimal";
import { IconButton, SortableHeader } from "./ui/index.js";
import { InstrumentIconTile } from "./InstrumentIconTile.js";
import { costCurrency, settledNet } from "../lib/cost-display.js";
import { fill } from "../lib/copy/fill.js";
import { ariaSortFor, type SortDirection } from "../lib/table-sort.js";
import { groupByMonth, type MonthStat } from "../lib/ledger-months.js";

/**
 * `<TransactionTable>` — the desktop ledger: one line per operation, read as
 * a sentence rather than as nine cells. The asset leads, with what happened to
 * it underneath (« Achat · 6 × 98.40 EUR »); the portfolio, the costs and what
 * the operation moved on the account follow.
 *
 * - **The amount is the net** ({@link settledNet}): the settled figure with
 *   its fees, taxes and withholding in, in the settling account's currency.
 *   The gross is stated under it whenever the two differ, so neither figure
 *   has to be worked out from the other. A kind with no single cash leg (an
 *   exchange, a transfer, a free-share attribution) has no net and shows its
 *   gross alone, labelled as such.
 * - **Month headers** when the caller asks for them ({@link groupByMonth}),
 *   in first-appearance order — the server decides the ledger's order and this
 *   table never re-sorts a page of it. A header carries the month's own count
 *   and volume when the caller has them ({@link monthStats}); they describe the
 *   month, not the part of it this page happens to hold.
 * - **The FX/settlement flags** (« Change », « Réglé en actif ») follow the
 *   kind on the second line: they answer the same question — what kind of
 *   event was this.
 *
 * **The `<Card>` is the caller's, not this component's** — the dashboard's
 * « Dernières transactions » block reuses this table inside a card that also
 * carries a heading and a link. `.activity-table` has to be a **direct child**
 * of the card for `activity.css`'s corner clip to apply.
 *
 * **Sorting is the server's** (`sortOrder`/`onToggleSort`): the rows are one
 * cursor page of a total order, so the date header reports the current
 * `order=` and asks the caller to re-read.
 *
 * The whole row opens the detail; the last cell's button is what a keyboard
 * reaches. Everything else a transaction carries stays in that detail.
 */
/** The monogram's length — the Positions table's own fallback tile. */
const MONOGRAM_LETTERS = 3;

export interface TransactionTableProps {
  readonly transactions: readonly TransactionResponse[];
  readonly portfolioNameById: ReadonlyMap<string, string>;
  readonly instrumentNames: ReadonlyMap<string, string>;
  /**
   * `hasIcon` per instrument id (`useInstrumentIcons`), so the asset cell
   * can lead with the instrument's logo — the monogram tile otherwise, as the
   * Positions table does. Omitted, every row shows the monogram.
   */
  readonly instrumentIcons?: ReadonlyMap<string, boolean>;
  readonly onOpenDetail: (id: string) => void;
  /**
   * The order the rows arrived in, when the caller lets the user change it.
   * **The server decides the order** (`GET /transactions?order=`) — this table
   * never re-sorts what it was handed. A caller that omits
   * {@link onToggleSort} gets a plain, unsortable date header (the dashboard's
   * five-row block, whose order is fixed at newest-first).
   */
  readonly sortOrder?: SortDirection;
  readonly onToggleSort?: () => void;
  /** Rows under month headers — the ledger's; the dashboard's five rows stay flat. */
  readonly groupByMonth?: boolean;
  /** Per `YYYY-MM`: the month's own count and volume, stated on its header. */
  readonly monthStats?: ReadonlyMap<string, MonthStat>;
  /** The row whose detail is open, marked as the current one. */
  readonly selectedId?: string;
  /**
   * Without the portfolio and the fees columns — for the ledger while its
   * detail panel is docked beside it, which states both for the open row.
   */
  readonly compact?: boolean;
}

/**
 * The FX/settlement facts a row can state without computing anything: whether
 * an FX rate other than the implied base was involved at all, and whether the
 * trade settled in an asset rather than in cash.
 */
export function fxSettlementFacts(t: TransactionResponse): readonly string[] {
  const parts: string[] = [];
  if (t.fxRateSource !== "IMPLIED_BASE") parts.push("Change");
  if (t.txnSettlementInstrumentId !== null) parts.push("Réglé en actif");
  return parts;
}

/**
 * What a row is called. An instrument's name when it has one; otherwise the
 * operation is on the cash itself — a deposit, an interest, a custody fee —
 * and it is called by its own label (a FEE's `note` is its « Libellé ») or,
 * failing that, « Espèces ». Never a bare dash: the line under it already says
 * what kind of operation it was.
 */
export function transactionHeadline(t: TransactionResponse, instrumentName: string): string {
  if (t.instrumentId !== null) return instrumentName;
  const label = t.note?.trim();
  return label !== undefined && label !== "" ? label : ACTIVITY_COPY.cashOperation;
}

/** The row's leading tile: the instrument's logo or monogram, or the currency of a cash operation. */
export function TransactionTile({
  transaction: t,
  name,
  icons,
}: {
  readonly transaction: TransactionResponse;
  readonly name: string;
  readonly icons: ReadonlyMap<string, boolean> | undefined;
}) {
  if (t.instrumentId === null) {
    return (
      <span className="k-monogram-tile k-mono" aria-hidden="true">
        {(costCurrency(t) ?? "").trim().slice(0, MONOGRAM_LETTERS)}
      </span>
    );
  }
  return (
    <InstrumentIconTile instrumentId={t.instrumentId} hasIcon={icons?.get(t.instrumentId) ?? false}>
      <span className="k-monogram-tile k-mono" aria-hidden="true">
        {name.slice(0, MONOGRAM_LETTERS)}
      </span>
    </InstrumentIconTile>
  );
}

/**
 * The amount cell, shared with the phone list: the net when the row has one,
 * with the gross under it when the two differ; the gross alone otherwise.
 * The gross always carries `transaction-gross-amount`, wherever it lands.
 */
export function TransactionAmount({
  transaction: t,
}: {
  readonly transaction: TransactionResponse;
}) {
  const net = settledNet(t);
  const gross = (
    <span data-testid="transaction-gross-amount">
      <LedgerAmount amount={t.grossAmount} currency={t.txnCurrency} />
    </span>
  );
  if (net === undefined) {
    return (
      <>
        <span className="activity-amount">{gross}</span>
        <span className="activity-cell-sub">{ACTIVITY_COPY.rowGross}</span>
      </>
    );
  }
  const netText = toDecimalString(net.amount);
  let sameAsGross = false;
  try {
    sameAsGross =
      net.currency.trim() === (t.txnCurrency ?? "").trim() &&
      net.amount.equals(parseDecimalString(t.grossAmount));
  } catch {
    sameAsGross = false;
  }
  if (sameAsGross) {
    // One figure, and it is both: the testid the ledger's journeys read stays on it.
    return (
      <span className="activity-amount" data-testid="transaction-net-amount">
        {gross}
      </span>
    );
  }
  return (
    <>
      <span className="activity-amount" data-testid="transaction-net-amount">
        <LedgerAmount amount={netText} currency={net.currency} />
      </span>
      <span className="activity-cell-sub">
        {ACTIVITY_COPY.rowGross} {gross}
      </span>
    </>
  );
}

export function TransactionTable({
  transactions,
  portfolioNameById,
  instrumentNames,
  instrumentIcons,
  onOpenDetail,
  sortOrder,
  onToggleSort,
  groupByMonth: grouped = false,
  monthStats,
  selectedId,
  compact = false,
}: TransactionTableProps) {
  const columnCount = compact ? 4 : 6;
  const sortable = onToggleSort !== undefined && sortOrder !== undefined;
  const sortState = sortable ? ({ key: "date", direction: sortOrder } as const) : undefined;
  const groups = grouped
    ? groupByMonth(transactions)
    : [{ key: "all", heading: "", rows: transactions }];

  const renderRow = (t: TransactionResponse) => {
    const instrumentName = resolveInstrumentName(instrumentNames, t.instrumentId);
    const fxFacts = fxSettlementFacts(t);
    const priced = t.quantity !== null || t.unitPrice !== null;
    return (
      <tr
        key={t.id}
        data-testid="transaction-table-row"
        className="activity-row"
        aria-current={selectedId === t.id ? "true" : undefined}
        // Row click opens the detail. The pointer affordance only — the row
        // is not a control, and the last cell's button is what keyboard and
        // assistive tech use.
        onClick={() => onOpenDetail(t.id)}
      >
        <td data-testid="transaction-date" className="k-mono activity-cell-date">
          {formatIsoDateFr(t.tradeDate)}
        </td>
        <td className="activity-cell-asset" title={instrumentName.title}>
          <span className="activity-asset">
            <TransactionTile transaction={t} name={instrumentName.text} icons={instrumentIcons} />
            <span className="activity-asset-text">
              {/* The name alone carries the test id: the ledger's e2e
                  journeys assert this element's exact text. */}
              <span data-testid="transaction-instrument" className="activity-asset-name">
                {transactionHeadline(t, instrumentName.text)}
              </span>
              <span className="activity-what">
                <span
                  data-testid="transaction-kind"
                  className="activity-kind"
                  data-tone={transactionKindTone(t.kind)}
                  style={{ color: transactionKindColor(t.kind) }}
                >
                  {transactionKindLabel(t.kind)}
                </span>
                {priced && (
                  <>
                    {" · "}
                    <span data-testid="transaction-quantity">
                      <LedgerAmount amount={t.quantity} currency={null} kind="quantity" />
                    </span>
                    {" × "}
                    <span data-testid="transaction-unit-price">
                      <LedgerAmount amount={t.unitPrice} currency={t.txnCurrency} />
                    </span>
                  </>
                )}
                {/* Only when there is something to flag. */}
                {fxFacts.length > 0 && (
                  <>
                    {" · "}
                    <span data-testid="transaction-fx-settlement-indicator">
                      {fxFacts.join(" · ")}
                    </span>
                  </>
                )}
              </span>
            </span>
          </span>
        </td>
        {!compact && (
          <>
            <td data-testid="transaction-portfolio" className="activity-cell-portfolio">
              {portfolioNameById.get(t.portfolioId) ?? t.portfolioId}
            </td>
            <td
              data-testid="transaction-fee-indicator"
              className="activity-table-num activity-cell-fees"
            >
              <LedgerAmount amount={t.feeAmount} currency={costCurrency(t)} />
              {t.withholdingAmount !== null && (
                <span className="activity-cell-sub">
                  {ACTIVITY_COPY.rowWithholding}{" "}
                  <LedgerAmount amount={t.withholdingAmount} currency={costCurrency(t)} />
                </span>
              )}
            </td>
          </>
        )}
        <td className="activity-table-num">
          <TransactionAmount transaction={t} />
        </td>
        <td className="activity-cell-actions">
          <IconButton
            icon="chevron-right"
            label={ACTIVITY_COPY.openDetail}
            size="sm"
            data-testid="transaction-open-detail"
            onClick={(event) => {
              // The row already handles the same action; without this
              // the click would run it twice.
              event.stopPropagation();
              onOpenDetail(t.id);
            }}
          />
        </td>
      </tr>
    );
  };

  return (
    <table className="activity-table" data-testid="transaction-table">
      <thead>
        <tr data-testid="transaction-table-header">
          {/* `aria-sort` on the columnheader, the action on the button
              inside it — `SortableHeader`'s own split. */}
          <th
            scope="col"
            className="activity-col-date"
            aria-sort={sortable ? ariaSortFor(sortState, "date") : undefined}
          >
            {sortable ? (
              <SortableHeader
                label={ACTIVITY_COPY.columnDate}
                sortKey="date"
                state={sortState}
                onToggle={() => onToggleSort?.()}
                testId="transaction-sort-date"
              />
            ) : (
              ACTIVITY_COPY.columnDate
            )}
          </th>
          <th scope="col">{ACTIVITY_COPY.columnOperation}</th>
          {!compact && (
            <>
              <th scope="col" className="activity-cell-portfolio activity-col-portfolio">
                {ACTIVITY_COPY.columnPortfolio}
              </th>
              <th scope="col" className="activity-table-num activity-col-fees">
                {ACTIVITY_COPY.columnFees}
              </th>
            </>
          )}
          <th scope="col" className="activity-table-num activity-col-amount">
            {ACTIVITY_COPY.columnNetAmount}
          </th>
          <th scope="col" className="activity-col-actions">
            <span className="k-visually-hidden">{ACTIVITY_COPY.columnActions}</span>
          </th>
        </tr>
      </thead>
      {groups.map((group) => {
        const stat = monthStats?.get(group.key);
        return (
          <tbody key={group.key}>
            {grouped && (
              <tr className="activity-month-row" data-testid="transaction-month">
                <th scope="rowgroup" colSpan={columnCount}>
                  <span className="activity-month-head">
                    <span className="activity-month-name">{group.heading}</span>
                    {stat !== undefined && (
                      <>
                        <span
                          className="activity-month-count"
                          data-testid="transaction-month-count"
                        >
                          {fill(
                            stat.count === 1
                              ? ACTIVITY_COPY.monthCountOne
                              : ACTIVITY_COPY.monthCountMany,
                            { count: String(stat.count) },
                          )}
                        </span>
                        <span
                          className="activity-month-volume"
                          data-testid="transaction-month-volume"
                        >
                          {ACTIVITY_COPY.monthVolume}{" "}
                          <LedgerAmount amount={stat.volume} currency={stat.currency} />
                        </span>
                      </>
                    )}
                  </span>
                </th>
              </tr>
            )}
            {group.rows.map(renderRow)}
          </tbody>
        );
      })}
    </table>
  );
}
