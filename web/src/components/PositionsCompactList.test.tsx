import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { CashBlockResponse, HoldingResponse } from "../lib/api-client.js";
import { computeAllocation } from "../lib/allocation.js";
import { allocationInputOf } from "../lib/cash-position.js";
import { PositionsCompactList } from "./PositionsCompactList.js";

function holding(
  instrumentId: string,
  displayName: string,
  value: string,
  kind = "SHARE",
): HoldingResponse {
  const money = (amount: string) => ({ amount, currency: "EUR", provenance: { derivedFrom: [] } });
  return {
    instrumentId,
    kind,
    displayName,
    symbol: null,
    sectorCode: null,
    domicileCountry: null,
    listingCountry: null,
    hasIcon: false,
    quantity: "1",
    currency: "EUR",
    pmp: money("1"),
    costBasis: money("1"),
    currentPrice: money(value),
    currentValue: money(value),
    unrealizedGainLoss: money("0"),
    dayChange: undefined,
    dayChangePercent: undefined,
    realizedGains: [],
  } as HoldingResponse;
}

const names = () => screen.getAllByTestId("holding-display-name").map((el) => el.textContent);

function renderList(holdings: readonly HoldingResponse[], total: string, cash?: CashBlockResponse) {
  const allocation = computeAllocation(
    allocationInputOf({
      holdings,
      totalValue: { amount: total, currency: "EUR", provenance: { derivedFrom: [] } },
      ...(cash === undefined ? {} : { cash }),
    }),
  );
  const onSelect = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PositionsCompactList
        holdings={holdings}
        allocation={allocation}
        cash={cash}
        onSelect={onSelect}
      />
    </QueryClientProvider>,
  );
  return onSelect;
}

describe("<PositionsCompactList>", () => {
  const holdings = [
    holding("b", "Bravo", "200"),
    holding("a", "Alpha", "100"),
    holding("e", "Echo", "600", "ETF"),
  ];

  it("groups by class, heaviest first, sorts inside each group from the control, and hands the pressed line to the route", () => {
    const onSelect = renderList(holdings, "900");
    expect(
      screen.getAllByTestId("positions-group").map((g) => g.getAttribute("data-kind")),
    ).toEqual(["ETF", "SHARE"]);
    expect(names()).toEqual(["Echo", "Bravo", "Alpha"]);

    // The direction toggle re-sorts inside the groups; the groups stay put.
    fireEvent.click(screen.getByTestId("holdings-card-sort-direction"));
    expect(names()).toEqual(["Echo", "Alpha", "Bravo"]);

    fireEvent.click(screen.getAllByTestId("holding-row-detail")[1]!);
    expect(onSelect).toHaveBeenCalledWith(holdings[1]);
  });

  it("closes with « Liquidités »: its share and value, and nothing to press", () => {
    renderList([holding("a", "Alpha", "200.00")], "1175.00", {
      totalBase: "975.00",
      currency: "EUR",
      isNegative: false,
      unconverted: [],
      byCurrency: [],
    });
    expect(names()).toEqual(["Alpha", "Liquidités"]);
    const cash = screen
      .getAllByTestId("holding-card")
      .find((row) => row.getAttribute("data-kind") === "CASH")!;
    expect(cash.querySelector("[data-testid='holding-current-value']")).toHaveTextContent(
      "975.00 EUR",
    );
    expect(cash.querySelector("[data-testid='holding-allocation-percentage']")?.textContent).toBe(
      "82.98%",
    );
    expect(cash.querySelector("button")).toBeNull();
  });
});
