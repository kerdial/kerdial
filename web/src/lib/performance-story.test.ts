import { describe, expect, it } from "vitest";
import { toDecimalString } from "@kerdial/core-decimal";
import type { ValuePoint } from "./chart-series.js";
import { computePeriodReturns } from "./period-returns.js";
import {
  buildReturnIndex,
  computeDrawdown,
  computePeriodBridge,
  summariseMonths,
} from "./performance-story.js";

function point(date: string, amount: string): ValuePoint {
  // `.value` is pixel-mapping only and unread by these functions.
  return { date, amount, value: -1 };
}

function series(rows: readonly (readonly [string, string, string])[]): {
  value: ValuePoint[];
  contributions: ValuePoint[];
} {
  return {
    value: rows.map(([date, value]) => point(date, value)),
    contributions: rows.map(([date, , contribution]) => point(date, contribution)),
  };
}

describe("buildReturnIndex", () => {
  it("takes a deposit out of the day's change: money coming in is not a gain", () => {
    const { value, contributions } = series([
      ["2026-01-01", "1000", "1000"],
      ["2026-01-02", "1100", "1000"], // +10 % market
      ["2026-01-03", "1600", "1500"], // +500 deposit, market flat
      ["2026-01-04", "1440", "1500"], // −10 % market
    ]);
    const index = buildReturnIndex(value, contributions);
    expect(index.map((entry) => entry.amount)).toEqual(["1", "1.1", "1.1", "0.99"]);
  });

  it("starts on the first day the portfolio is worth something, skipping the modelled zero", () => {
    const { value, contributions } = series([
      ["2026-01-01", "0", "0"],
      ["2026-01-02", "500", "500"],
      ["2026-01-03", "550", "500"],
    ]);
    const index = buildReturnIndex(value, contributions);
    expect(index.map((entry) => [entry.date, entry.amount])).toEqual([
      ["2026-01-02", "1"],
      ["2026-01-03", "1.1"],
    ]);
  });

  it("carries the index flat over a day whose contribution is unreadable, never booking the flow as a gain", () => {
    const value = [point("2026-01-01", "1000"), point("2026-01-02", "1500")];
    const contributions = [point("2026-01-01", "1000")];
    expect(buildReturnIndex(value, contributions).map((entry) => entry.amount)).toEqual(["1", "1"]);
  });
});

describe("computePeriodBridge", () => {
  it("splits the change in value into net flows and gain, in Decimal", () => {
    const { value, contributions } = series([
      ["2026-01-01", "1000.10", "900.00"],
      ["2026-01-15", "1300.00", "1100.00"],
      ["2026-01-31", "1250.40", "1100.00"],
    ]);
    expect(computePeriodBridge(value, contributions)).toEqual({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
      startValue: "1000.1",
      endValue: "1250.4",
      netFlows: "200",
      gain: "50.3",
    });
  });

  it("is undefined when an end's contribution is missing, or with a single point", () => {
    const value = [point("2026-01-01", "1000"), point("2026-01-02", "1100")];
    expect(computePeriodBridge(value, [point("2026-01-01", "900")])).toBeUndefined();
    expect(computePeriodBridge([value[0]!], [point("2026-01-01", "900")])).toBeUndefined();
  });
});

describe("computeDrawdown", () => {
  it("finds the deepest fall from a high, its dates, and when the high was regained", () => {
    const index = [
      point("2026-01-01", "1"),
      point("2026-01-02", "1.2"),
      point("2026-01-03", "1.08"),
      point("2026-01-04", "0.96"),
      point("2026-01-05", "1.1"),
      point("2026-01-06", "1.25"),
      point("2026-01-07", "1.2"),
    ];
    const { points, max } = computeDrawdown(index);
    expect(points.map((entry) => toDecimalString(entry.pct))).toEqual([
      "0",
      "0",
      "-0.1",
      "-0.2",
      toDecimalString(points[4]!.pct),
      "0",
      "-0.04",
    ]);
    expect(max).toEqual({
      pct: points[3]!.pct,
      peakDate: "2026-01-02",
      troughDate: "2026-01-04",
      recoveryDate: "2026-01-06",
    });
  });

  it("leaves the recovery date open while still below the high, and has no episode on a rising series", () => {
    const falling = computeDrawdown([point("2026-01-01", "1"), point("2026-01-02", "0.9")]);
    expect(falling.max?.recoveryDate).toBeUndefined();
    expect(computeDrawdown([point("2026-01-01", "1"), point("2026-01-02", "1.1")]).max).toBe(
      undefined,
    );
  });
});

describe("summariseMonths", () => {
  it("counts the positive months and names the best and worst, ignoring months with no return", () => {
    const index = [
      point("2025-12-31", "1"),
      point("2026-01-31", "1.05"),
      point("2026-02-28", "1.008"),
      point("2026-03-31", "1.0584"),
    ];
    const summary = summariseMonths(computePeriodReturns(index, "month").returns);
    expect(summary?.total).toBe(3);
    expect(summary?.positive).toBe(2);
    expect(summary?.best.period).toBe("2026-01");
    expect(summary?.worst.period).toBe("2026-02");
    expect(summariseMonths([])).toBeUndefined();
  });
});
