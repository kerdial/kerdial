import { parseDecimalString, toDecimalString } from "@kerdial/core-decimal";
import { PERFORMANCE_COPY } from "../lib/copy/performance.js";
import { fill } from "../lib/copy/fill.js";
import { resolveMinorUnit } from "../lib/currency-scale.js";
import type { PeriodBridge } from "../lib/performance-story.js";
import { toAutomatedFigure } from "../lib/synthetic-figure.js";
import { Figure } from "./Figure.js";

/**
 * `GainBridge.tsx` — the Performance screen's first answer, as one bar: the
 * value the period started on, what was paid in (or taken out), and what the
 * money earned (or lost) — three parts that add up to the value it ended on.
 *
 * The bar is sized on each part's *magnitude*: a withdrawal or a loss cannot
 * be a negative width, so its sign is carried by its label, its colour and
 * its signed amount under the bar — never by the bar alone. The amounts sit
 * in a list beside the bar rather than inside it: a part worth 2 % of the
 * total is a sliver no label fits in.
 */

export interface GainBridgeProps {
  readonly bridge: PeriodBridge;
  readonly currency: string;
}

type Tone = "start" | "flow" | "gain" | "loss";

export function GainBridge({ bridge, currency }: GainBridgeProps) {
  const scale = resolveMinorUnit(currency);
  const netFlows = parseDecimalString(bridge.netFlows);
  const gain = parseDecimalString(bridge.gain);

  const parts: readonly { key: string; tone: Tone; label: string; amount: string }[] = [
    {
      key: "start",
      tone: "start",
      label: fill(PERFORMANCE_COPY.bridgeStart, { date: bridge.startDate }),
      amount: bridge.startValue,
    },
    {
      key: "flows",
      tone: "flow",
      label: netFlows.lt(0) ? PERFORMANCE_COPY.bridgeWithdrawals : PERFORMANCE_COPY.bridgeDeposits,
      amount: bridge.netFlows,
    },
    {
      key: "gain",
      tone: gain.lt(0) ? "loss" : "gain",
      label: gain.lt(0) ? PERFORMANCE_COPY.bridgeLosses : PERFORMANCE_COPY.bridgeGains,
      amount: bridge.gain,
    },
  ];

  return (
    <div className="perf-bridge" data-testid="performance-bridge">
      <div className="perf-bridge-bar" aria-hidden="true">
        {parts.map((part) => (
          <span
            key={part.key}
            className="perf-bridge-seg"
            data-tone={part.tone}
            // flex-grow takes the decimal as written: no float is made of it.
            style={{ flexGrow: toDecimalString(parseDecimalString(part.amount).abs()) }}
          />
        ))}
      </div>

      <dl className="perf-bridge-parts" aria-label={PERFORMANCE_COPY.bridgeLabel}>
        {parts.map((part) => (
          <div key={part.key} data-testid={`performance-bridge-${part.key}`}>
            <dt>
              <span className="perf-bridge-swatch" data-tone={part.tone} aria-hidden="true" />
              {part.label}
            </dt>
            <dd>
              <Figure
                value={toAutomatedFigure(part.amount, currency)}
                scale={scale}
                showProvenance={false}
              />
            </dd>
          </div>
        ))}
      </dl>

      <p className="perf-note" data-testid="performance-bridge-total">
        {"= "}
        <strong>
          <Figure
            value={toAutomatedFigure(bridge.endValue, currency)}
            scale={scale}
            showProvenance={false}
          />
        </strong>{" "}
        {fill(PERFORMANCE_COPY.bridgeTotalAt, { date: bridge.endDate })}{" "}
        {PERFORMANCE_COPY.bridgeNote}
      </p>
    </div>
  );
}
