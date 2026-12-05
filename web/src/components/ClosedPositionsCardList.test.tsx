import * as Tooltip from "@radix-ui/react-tooltip";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import type { ClosedPositionResponse, RealizedGainResponse } from "../lib/api-client.js";
import { ClosedPositionsCardList } from "./ClosedPositionsCardList.js";

/**
 * UR-42/UR-44/UR-46/AC-329. `ClosedPositionsCardList.test.tsx` mirrors every one of these — same
 * data, same formatters, different markup.
 *
 * The `@tanstack/react-virtual` mock is `HoldingsTable.test.tsx`'s, for its
 * reason verbatim: jsdom has no layout engine, so the real virtualiser
 * measures a zero-size rect and renders **zero** rows regardless of fixture
 * size. The genuine windowing is a browser property and is proven in e2e; this
 * mock renders every row so each row's own content can be asserted here.
 */
const PORTFOLIO_A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

function gain(overrides: Partial<RealizedGainResponse> = {}): RealizedGainResponse {
  return {
    portfolioId: PORTFOLIO_A,
    tradeDate: "2024-03-14",
    quantitySold: "12",
    gainBase: { amount: "250.00", currency: "EUR", provenance: { derivedFrom: [] } },
    gainNative: { amount: "270.00", currency: "USD", provenance: { derivedFrom: [] } },
    fxComponentBase: { amount: "-20.00", currency: "EUR", provenance: { derivedFrom: [] } },
    proceedsBase: { amount: "1250.00", currency: "EUR", provenance: { derivedFrom: [] } },
    ...overrides,
  };
}

function closedPosition(overrides: Partial<ClosedPositionResponse> = {}): ClosedPositionResponse {
  return {
    instrumentId: "11111111-1111-1111-1111-111111111111",
    kind: "SHARE",
    displayName: "Nokia Oyj",
    hasIcon: false,
    currency: "EUR",
    totalRealizedGainBase: { amount: "250.00", currency: "EUR", provenance: { derivedFrom: [] } },
    totalRealizedGainNative: { amount: "270.00", currency: "USD", provenance: { derivedFrom: [] } },
    totalFxComponentBase: { amount: "-20.00", currency: "EUR", provenance: { derivedFrom: [] } },
    totalDisposedCostBasisBase: {
      amount: "1000.00",
      currency: "EUR",
      provenance: { derivedFrom: [] },
    },
    realizedGains: [gain()],
    ...overrides,
  };
}

async function renderList(closedPositions: readonly ClosedPositionResponse[]): Promise<void> {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const rootRoute = createRootRoute();
  const routeTree = rootRoute.addChildren([
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/",
      component: () => (
        <QueryClientProvider client={queryClient}>
          <Tooltip.Provider delayDuration={200}>
            <ClosedPositionsCardList closedPositions={closedPositions} />
          </Tooltip.Provider>
        </QueryClientProvider>
      ),
    }),
    createRoute({ getParentRoute: () => rootRoute, path: "/instruments/$instrumentId" }),
    createRoute({ getParentRoute: () => rootRoute, path: "/activity" }),
  ]);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render((<RouterProvider router={router} />) as ReactElement);
  await screen.findByTestId("closed-positions-card-list");
}

const money = (amount: string) => ({ amount, currency: "EUR", provenance: { derivedFrom: [] } });

describe("<ClosedPositionsCardList> — the phone list", () => {
  const winner = closedPosition({
    realizedGains: [gain({ tradeDate: "2024-03-14" }), gain({ tradeDate: "2025-01-09" })],
  });
  const loser = closedPosition({
    instrumentId: "22222222-2222-2222-2222-222222222222",
    displayName: "Orange",
    totalRealizedGainBase: money("-50.00"),
    totalDisposedCostBasisBase: money("600.00"),
  });

  it("sums the lines in the summary: the total with its rate on the cost sold, gains and losses apart", async () => {
    await renderList([winner, loser]);
    // 250 − 50 over 1000 + 600.
    expect(screen.getByTestId("closed-positions-total")).toHaveTextContent("200.00 EUR");
    expect(screen.getByTestId("closed-positions-total")).toHaveAttribute("data-sign", "gain");
    expect(screen.getByTestId("closed-positions-total-rate")).toHaveTextContent("12.50%");
    expect(screen.getByTestId("closed-positions-gains")).toHaveTextContent("250.00 EUR");
    expect(screen.getByTestId("closed-positions-gains")).toHaveTextContent("1 ligne");
    expect(screen.getByTestId("closed-positions-losses")).toHaveTextContent("50.00 EUR");
    expect(screen.getByTestId("closed-positions-losses")).toHaveAttribute("data-tone", "loss");
  });

  it("a row states the result, its direction in words, the return and the day of the last sale; the rest is in the sheet it opens", async () => {
    await renderList([winner, loser]);
    const [row] = screen.getAllByTestId("closed-position-card");
    expect(row).toHaveTextContent("Nokia Oyj");
    expect(row).toHaveTextContent("250.00 EUR");
    expect(row).toHaveTextContent("25.00%");
    expect(row).toHaveTextContent("clôturée le 2025-01-09");
    expect(row!.querySelector("[data-testid='closed-position-result-label']")).toHaveTextContent(
      "Plus-value réalisée",
    );
    // The cost sold is not on the row.
    expect(row).not.toHaveTextContent("1 000.00");
    expect(screen.queryByTestId("closed-position-detail")).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByTestId("closed-position-row-detail")[0]!);
    const sheet = screen.getByTestId("closed-position-detail");
    expect(sheet).toHaveAttribute("role", "dialog");
    expect(screen.getByTestId("closed-position-disposed-cost-basis")).toHaveTextContent(
      "1 000.00 EUR",
    );
    expect(screen.getByTestId("closed-position-realized-native")).toHaveTextContent("270.00 USD");
    expect(screen.getByTestId("closed-position-fx-component")).toHaveTextContent("20.00 EUR");
    expect(screen.getAllByTestId("closed-position-sale-lot")).toHaveLength(2);
    expect(screen.getByTestId("closed-position-open-instrument")).toHaveAttribute(
      "href",
      "/instruments/11111111-1111-1111-1111-111111111111",
    );
  });
});
