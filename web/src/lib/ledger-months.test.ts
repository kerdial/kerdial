import { describe, expect, it } from "vitest";
import { groupByMonth } from "./ledger-months.js";

describe("groupByMonth", () => {
  it("groups under French month headings, in the order the rows arrived", () => {
    const groups = groupByMonth([
      { tradeDate: "2026-08-12", id: "a" },
      { tradeDate: "2026-08-01", id: "b" },
      { tradeDate: "2026-07-30", id: "c" },
    ]);
    expect(groups.map((g) => [g.key, g.heading, g.rows.map((r) => r.id)])).toEqual([
      ["2026-08", "Août 2026", ["a", "b"]],
      ["2026-07", "Juillet 2026", ["c"]],
    ]);
  });

  it("never re-sorts: an ascending page stays ascending", () => {
    const groups = groupByMonth([{ tradeDate: "2026-01-05" }, { tradeDate: "2026-02-05" }]);
    expect(groups.map((g) => g.key)).toEqual(["2026-01", "2026-02"]);
  });
});
