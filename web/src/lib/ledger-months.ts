/**
 * `ledger-months.ts` — the ledger's rows under month headers, for the desktop
 * table and the phone list alike.
 */

/**
 * `"2026-08"` -> `"Août 2026"`. Keyed by the ISO month substring, so this is a
 * lookup over an already-validated string and not a date parse.
 */
const MONTH_NAMES: Readonly<Record<string, string>> = {
  "01": "Janvier",
  "02": "Février",
  "03": "Mars",
  "04": "Avril",
  "05": "Mai",
  "06": "Juin",
  "07": "Juillet",
  "08": "Août",
  "09": "Septembre",
  "10": "Octobre",
  "11": "Novembre",
  "12": "Décembre",
};

function formatMonthHeading(isoDate: string): string {
  const [year, month] = isoDate.split("-");
  const name = month === undefined ? undefined : MONTH_NAMES[month];
  // An unparseable date heads its own group under the raw value rather than
  // being silently folded into another month's.
  return name === undefined || year === undefined ? isoDate : `${name} ${year}`;
}

export interface MonthGroup<T> {
  /** `YYYY-MM` — the calendar read's own `period` spelling. */
  readonly key: string;
  readonly heading: string;
  readonly rows: readonly T[];
}

/**
 * Groups by month in **first-appearance order**, never re-sorting: the server
 * decides the ledger's order, and a client-side sort here would silently
 * disagree with the page the cursor pagination is walking.
 */
export function groupByMonth<T extends { readonly tradeDate: string }>(
  rows: readonly T[],
): readonly MonthGroup<T>[] {
  const groups: { key: string; heading: string; rows: T[] }[] = [];
  const byKey = new Map<string, { key: string; heading: string; rows: T[] }>();
  for (const row of rows) {
    const key = row.tradeDate.slice(0, 7);
    let group = byKey.get(key);
    if (group === undefined) {
      group = { key, heading: formatMonthHeading(row.tradeDate), rows: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    group.rows.push(row);
  }
  return groups;
}

/** What a month header states beside its name, when the caller has it. */
export interface MonthStat {
  readonly count: number;
  /** A decimal string in {@link currency}. */
  readonly volume: string;
  readonly currency: string;
}
