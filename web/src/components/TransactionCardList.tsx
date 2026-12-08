import type { TransactionResponse } from "../lib/api-client.js";
import { ACTIVITY_COPY } from "../lib/copy/activity.js";
import { fill } from "../lib/copy/fill.js";
import { costCurrency } from "../lib/cost-display.js";
import { formatIsoDateFr } from "../lib/history-status-copy.js";
import { resolveInstrumentName } from "../lib/instrument-names.js";
import { groupByMonth } from "../lib/ledger-months.js";
import {
  transactionKindColor,
  transactionKindLabel,
  transactionKindTone,
} from "../lib/transaction-kind.js";
import { LedgerAmount } from "./LedgerAmount.js";
import {
  TransactionAmount,
  TransactionTile,
  fxSettlementFacts,
  transactionHeadline,
  type TransactionTableProps,
} from "./TransactionTable.js";
import { Card } from "./ui/index.js";

/**
 * `<TransactionCardList>` — the ledger on a phone: the same months, the same
 * facts and the same formatters as `TransactionTable`, as stacked rows rather
 * than columns. `ActivityView.tsx` mounts exactly one of the two.
 *
 * A row is three short lines beside the instrument's tile — the name, what
 * happened to it (« Achat · 6 × 98.40 EUR »), then the date and the portfolio —
 * with the net amount on the right and the gross under it when they differ
 * (`TransactionAmount`, the table's own cell). Never a horizontal scroll:
 * there is no table here to scroll.
 *
 * The whole row **is** the tap target, one `<button>`: two targets for one
 * action is exactly what a stacked row is trying to avoid.
 */
export type TransactionCardListProps = TransactionTableProps;

export function TransactionCardList({
  transactions,
  portfolioNameById,
  instrumentNames,
  instrumentIcons,
  onOpenDetail,
  monthStats,
}: TransactionCardListProps) {
  const renderRow = (t: TransactionResponse) => {
    const instrumentName = resolveInstrumentName(instrumentNames, t.instrumentId);
    const fxFacts = fxSettlementFacts(t);
    const hasCost = t.feeAmount !== null || t.withholdingAmount !== null;
    return (
      <li key={t.id} data-testid="transaction-card" className="activity-card">
        <button
          type="button"
          data-testid="transaction-open-detail"
          className="activity-mrow"
          aria-label={`Voir le détail : ${instrumentName.text}, ${formatIsoDateFr(t.tradeDate)}`}
          onClick={() => onOpenDetail(t.id)}
        >
          <TransactionTile transaction={t} name={instrumentName.text} icons={instrumentIcons} />
          <span className="activity-mrow-text">
            <span
              data-testid="transaction-instrument"
              className="activity-mrow-name"
              title={instrumentName.title}
            >
              {transactionHeadline(t, instrumentName.text)}
            </span>
            <span className="activity-mrow-line">
              <span
                data-testid="transaction-kind"
                className="activity-kind"
                data-tone={transactionKindTone(t.kind)}
                style={{ color: transactionKindColor(t.kind) }}
              >
                {transactionKindLabel(t.kind)}
              </span>
              {/* A DEPOSIT has neither a quantity nor a unit price, and
                  « — × — » states that twice while saying nothing. */}
              {(t.quantity !== null || t.unitPrice !== null) && (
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
            </span>
            <span className="activity-mrow-line activity-mrow-meta">
              <span data-testid="transaction-date">{formatIsoDateFr(t.tradeDate)}</span>
              {" · "}
              <span data-testid="transaction-portfolio">
                {portfolioNameById.get(t.portfolioId) ?? t.portfolioId}
              </span>
              {hasCost && (
                <span data-testid="transaction-fee-indicator">
                  {t.feeAmount !== null && (
                    <>
                      {ACTIVITY_COPY.cardFees}
                      <LedgerAmount amount={t.feeAmount} currency={costCurrency(t)} />
                    </>
                  )}
                  {t.withholdingAmount !== null && (
                    <>
                      {ACTIVITY_COPY.cardWithholding}
                      <LedgerAmount amount={t.withholdingAmount} currency={costCurrency(t)} />
                    </>
                  )}
                </span>
              )}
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
          <span className="activity-mrow-amount">
            <TransactionAmount transaction={t} />
          </span>
        </button>
      </li>
    );
  };

  return (
    <div data-testid="transaction-card-list" className="activity-cards">
      {groupByMonth(transactions).map((group) => {
        const stat = monthStats?.get(group.key);
        return (
          <section key={group.key} className="activity-month">
            <div className="activity-month-mhead">
              <h2 className="activity-month-name">{group.heading}</h2>
              {stat !== undefined && (
                <span className="activity-month-count" data-testid="transaction-month-count">
                  {fill(
                    stat.count === 1 ? ACTIVITY_COPY.monthCountOne : ACTIVITY_COPY.monthCountMany,
                    { count: String(stat.count) },
                  )}
                </span>
              )}
            </div>
            <Card padding="none">
              <ul className="activity-month-rows">{group.rows.map(renderRow)}</ul>
            </Card>
          </section>
        );
      })}
    </div>
  );
}
