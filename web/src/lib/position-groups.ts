import { Decimal } from "@kerdial/core-decimal";
import { formatUnitsAsPercentage, type AllocationRowResult } from "./allocation.js";
import { CASH_CLASS, assetClassRank } from "./asset-class.js";
import { drawnPercents } from "./cash-position.js";
import {
  positionRowId,
  sortPositions,
  type HoldingSortState,
  type PositionRow,
} from "./holding-sort.js";
import { sumDecimalAmounts } from "./positions.js";

/**
 * `position-groups.ts` — the Positions screen's open lines, rangées par classe
 * d'actif: one group per kind, heaviest group first and the cash last, each
 * group's rows in the table's current sort.
 *
 * **No second apportionment.** A group's share is the sum of the `units` the
 * one `computeAllocation` call already apportioned to its rows, formatted by
 * `allocation.ts`'s own formatter — so a group's printed percentage is exactly
 * the sum of the percentages printed under it. A group with a row whose share
 * could not be computed states no share at all rather than a partial one.
 *
 * The result is a **flat** list (a group header, then its rows) because that
 * is what a window virtualiser indexes; the grouping is carried by the items,
 * not by nesting.
 */

const ZERO = new Decimal(0);

export interface PositionGroup {
  readonly kind: string;
  readonly count: number;
  /** `undefined` when any of the group's rows has no apportioned share. */
  readonly percentageText: string | undefined;
  /** The bar's width in percent of the whole, `undefined` when there is nothing to draw. */
  readonly barPercent: number | undefined;
  /** The sum of the rows' values, with their currency — `undefined` when the rows do not share one. */
  readonly value: { readonly amount: string; readonly currency: string } | undefined;
  /**
   * The sum of the rows' latent results — `undefined` for a group with no
   * instrument in it (the cash) or whose rows do not share a currency.
   */
  readonly unrealized: { readonly amount: string; readonly currency: string } | undefined;
}

export type PositionListItem =
  | { readonly type: "group"; readonly group: PositionGroup; readonly first: boolean }
  | { readonly type: "row"; readonly row: PositionRow; readonly last: boolean };

function kindOf(row: PositionRow): string {
  return row.type === "holding" ? row.holding.kind : CASH_CLASS;
}

function valueOf(row: PositionRow): { readonly amount: string; readonly currency: string } {
  return row.type === "holding"
    ? { amount: row.holding.currentValue.amount, currency: row.holding.currentValue.currency }
    : { amount: row.cash.totalBase, currency: row.cash.currency };
}

function groupOf(
  kind: string,
  rows: readonly PositionRow[],
  allocationById: ReadonlyMap<string, AllocationRowResult>,
): { readonly group: PositionGroup; readonly units: Decimal | undefined } {
  let units: Decimal | undefined = ZERO;
  for (const row of rows) {
    const rowUnits = allocationById.get(positionRowId(row))?.units;
    if (rowUnits === undefined || units === undefined) {
      units = undefined;
      break;
    }
    units = units.plus(rowUnits);
  }

  const values = rows.map(valueOf);
  const currency = values[0]?.currency;
  const sameCurrency = currency !== undefined && values.every((v) => v.currency === currency);

  const latent = rows.flatMap((row) =>
    row.type === "holding" ? [row.holding.unrealizedGainLoss] : [],
  );
  const latentCurrency = latent[0]?.currency;
  const sameLatentCurrency =
    latentCurrency !== undefined && latent.every((v) => v.currency === latentCurrency);

  return {
    units,
    group: {
      kind,
      count: rows.length,
      percentageText: units === undefined ? undefined : formatUnitsAsPercentage(units),
      barPercent: units === undefined ? undefined : drawnPercents([units])[0],
      value: sameCurrency
        ? { amount: sumDecimalAmounts(values.map((v) => v.amount)).toString(), currency }
        : undefined,
      unrealized: sameLatentCurrency
        ? {
            amount: sumDecimalAmounts(latent.map((v) => v.amount)).toString(),
            currency: latentCurrency,
          }
        : undefined,
    },
  };
}

export function buildPositionList(
  rows: readonly PositionRow[],
  sort: HoldingSortState,
  allocationById: ReadonlyMap<string, AllocationRowResult>,
): readonly PositionListItem[] {
  const byKind = new Map<string, PositionRow[]>();
  for (const row of rows) {
    const kind = kindOf(row);
    const bucket = byKind.get(kind);
    if (bucket === undefined) byKind.set(kind, [row]);
    else bucket.push(row);
  }

  const groups = [...byKind.entries()].map(([kind, kindRows]) => ({
    ...groupOf(kind, kindRows, allocationById),
    rows: sortPositions(kindRows, sort, allocationById),
  }));

  // Heaviest first; a group with no computable share goes after the ones that
  // have one, and the locked class order breaks every tie.
  groups.sort((a, b) => {
    // « Liquidités » closes the list whatever it weighs: it is not a class of
    // instruments, and a reader looks for it in one place.
    const aCash = a.group.kind === CASH_CLASS;
    const bCash = b.group.kind === CASH_CLASS;
    if (aCash !== bCash) return aCash ? 1 : -1;
    if (a.units !== undefined && b.units !== undefined) {
      const byUnits = b.units.comparedTo(a.units);
      if (byUnits !== 0) return byUnits;
    } else if (a.units !== undefined) return -1;
    else if (b.units !== undefined) return 1;
    return assetClassRank(a.group.kind) - assetClassRank(b.group.kind);
  });

  const items: PositionListItem[] = [];
  groups.forEach((entry, groupIndex) => {
    items.push({ type: "group", group: entry.group, first: groupIndex === 0 });
    entry.rows.forEach((row, rowIndex) => {
      items.push({ type: "row", row, last: rowIndex === entry.rows.length - 1 });
    });
  });
  return items;
}
