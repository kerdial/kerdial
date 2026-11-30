import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { DividendInstrumentRow } from "../lib/api-client.js";
import { dividendSummaryQueryOptions } from "../lib/queries.js";

/** What a holdings table needs to print each line's dividends: the rows by instrument, and their unit. */
export interface DividendsByInstrument {
  readonly byInstrument: ReadonlyMap<string, DividendInstrumentRow>;
  readonly currency: string;
}

/**
 * The all-time dividend summary, indexed by instrument, for the Positions
 * tables' « Dividendes bruts perçus » sub-line.
 *
 * It is the Dividendes screen's own read and key (`portfolio` scopes it to one
 * portfolio, absent means every portfolio), so every transaction write already
 * invalidates it. `undefined` while loading **and** on failure: the sub-line is
 * secondary to the table, so a refused summary leaves the lines without it
 * rather than putting an error on a screen whose own figures loaded.
 */
export function useDividendsByInstrument(portfolio?: string): DividendsByInstrument | undefined {
  const { data } = useQuery(
    dividendSummaryQueryOptions(portfolio === undefined ? {} : { portfolio }),
  );
  return useMemo(() => {
    if (data === undefined) return undefined;
    return {
      byInstrument: new Map(data.instruments.map((row) => [row.instrumentId, row])),
      currency: data.baseCurrency,
    };
  }, [data]);
}
