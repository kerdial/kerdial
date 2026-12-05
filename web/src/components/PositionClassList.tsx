import { useMemo } from "react";
import type { AllocationResult } from "../lib/allocation.js";
import type { CashBlockResponse, HoldingResponse } from "../lib/api-client.js";
import { CASH_CLASS, assetClassColor, assetClassLabel } from "../lib/asset-class.js";
import { fill } from "../lib/copy/fill.js";
import { HOLDINGS_COPY } from "../lib/copy/holdings.js";
import { resolveMinorUnit } from "../lib/currency-scale.js";
import { DEFAULT_HOLDING_SORT, positionRows } from "../lib/holding-sort.js";
import { buildPositionList } from "../lib/position-groups.js";
import { toAutomatedFigure } from "../lib/synthetic-figure.js";
import { Figure } from "./Figure.js";

/**
 * `PositionClassList.tsx` — the Répartition tab's numeric read on a phone: one
 * row per asset class under the stacked bar, stating its share, its value and
 * its latent result. The same groups, in the same order, as the open lines'
 * list (`position-groups.ts`), from the route's one allocation.
 */

export interface PositionClassListProps {
  readonly holdings: readonly HoldingResponse[];
  /** The route's single `computeAllocation` result — read, never recomputed. */
  readonly allocation: AllocationResult;
  readonly cash?: CashBlockResponse | undefined;
}

export function PositionClassList({ holdings, allocation, cash }: PositionClassListProps) {
  const groups = useMemo(() => {
    const byId = new Map(allocation.rows.map((row) => [row.instrumentId, row]));
    return buildPositionList(positionRows(holdings, cash), DEFAULT_HOLDING_SORT, byId).flatMap(
      (item) => (item.type === "group" ? [item.group] : []),
    );
  }, [holdings, cash, allocation.rows]);

  return (
    <ul
      className="pos-classes"
      aria-label={HOLDINGS_COPY.classList}
      data-testid="positions-classes"
    >
      {groups.map((group) => (
        <li
          key={group.kind}
          className="pos-class"
          data-testid="positions-class-row"
          data-kind={group.kind}
        >
          <span
            className="pos-group-dot"
            style={{ background: assetClassColor(group.kind) }}
            aria-hidden="true"
          />
          <span className="pos-class-name">
            {assetClassLabel(group.kind)}
            {group.kind !== CASH_CLASS && (
              <span className="pos-group-count">
                {fill(
                  group.count === 1 ? HOLDINGS_COPY.groupLinesOne : HOLDINGS_COPY.groupLinesMany,
                  {
                    count: String(group.count),
                  },
                )}
              </span>
            )}
          </span>
          <span className="pos-group-share k-num">{group.percentageText ?? "—"}</span>
          <span className="pos-class-figures">
            {group.value !== undefined && (
              <span className="pos-mrow-value">
                <Figure
                  value={toAutomatedFigure(group.value.amount, group.value.currency)}
                  scale={resolveMinorUnit(group.value.currency)}
                  showProvenance={false}
                />
              </span>
            )}
            {group.unrealized !== undefined && (
              <span className="pos-mrow-pl" data-testid="positions-class-unrealized">
                <Figure
                  value={toAutomatedFigure(group.unrealized.amount, group.unrealized.currency)}
                  scale={resolveMinorUnit(group.unrealized.currency)}
                  showProvenance={false}
                />
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
