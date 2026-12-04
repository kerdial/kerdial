import { describe, expect, it } from "vitest";
import { computeAllocation } from "./allocation.js";
import type { HoldingResponse } from "./api-client.js";
import { allocationInputOf } from "./cash-position.js";
import { positionRows } from "./holding-sort.js";
import { buildPositionList } from "./position-groups.js";

const money = (amount: string, currency = "EUR") => ({
  amount,
  currency,
  provenance: { derivedFrom: [] },
});

function holding(instrumentId: string, kind: string, value: string, currency = "EUR") {
  return {
    instrumentId,
    kind,
    displayName: instrumentId,
    symbol: null,
    sectorCode: null,
    domicileCountry: null,
    listingCountry: null,
    hasIcon: false,
    quantity: "1",
    currency,
    pmp: money("1", currency),
    costBasis: money("1", currency),
    currentPrice: money("1", currency),
    currentValue: money(value, currency),
    unrealizedGainLoss: money("0", currency),
    realizedGains: [],
  } satisfies HoldingResponse;
}

const CASH = {
  totalBase: "100.00",
  currency: "EUR",
  isNegative: false,
  unconverted: [],
  byCurrency: [],
};

function listOf(holdings: readonly HoldingResponse[], total: string, cash = CASH) {
  const allocation = computeAllocation(
    allocationInputOf({ holdings, totalValue: money(total), cash }),
  );
  const byId = new Map(allocation.rows.map((row) => [row.instrumentId, row]));
  return buildPositionList(positionRows(holdings, cash), { key: "value", direction: "desc" }, byId);
}

describe("buildPositionList", () => {
  it("lists the heaviest class first, each header followed by its rows in the given sort", () => {
    const items = listOf(
      [
        holding("a", "SHARE", "100.00"),
        holding("b", "ETF", "500.00"),
        holding("c", "SHARE", "250.00"),
        holding("d", "CRYPTO", "50.00"),
      ],
      "1000.00",
    );
    expect(
      items.map((item) =>
        item.type === "group"
          ? `${item.group.kind} ${item.group.percentageText ?? "?"}`
          : item.row.type === "holding"
            ? item.row.holding.instrumentId
            : "cash",
      ),
    ).toEqual([
      "ETF 50.00%",
      "b",
      "SHARE 35.00%",
      "c",
      "a",
      // The cash weighs more than the crypto and still closes the list.
      "CRYPTO 5.00%",
      "d",
      "CASH 10.00%",
      "cash",
    ]);
    expect(items.filter((item) => item.type === "row" && item.last)).toHaveLength(4);
  });

  it("a group's share is the sum of its rows' apportioned shares, and its value their sum", () => {
    // Three equal thirds: 33.34 + 33.33 + 33.33 once apportioned.
    const items = listOf(
      [holding("a", "SHARE", "1.00"), holding("b", "SHARE", "1.00"), holding("c", "ETF", "1.00")],
      "3.00",
      { ...CASH, totalBase: "0" },
    );
    const share = items.flatMap((item) =>
      item.type === "group" && item.group.kind === "SHARE" ? [item.group] : [],
    )[0];
    expect(["66.67%", "66.66%"]).toContain(share?.percentageText);
    expect(share?.value).toEqual({ amount: "2", currency: "EUR" });
  });

  it("states no value for a group whose rows are not in one currency", () => {
    const items = listOf(
      [holding("a", "SHARE", "1.00"), holding("b", "SHARE", "1.00", "USD")],
      "2.00",
      { ...CASH, totalBase: "0" },
    );
    const group = items.flatMap((item) => (item.type === "group" ? [item.group] : []))[0];
    expect(group?.value).toBeUndefined();
    expect(group?.percentageText).toBeUndefined();
  });
});
