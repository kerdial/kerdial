import type { DividendInstrumentRow } from "../lib/api-client.js";
import { HOLDINGS_COPY } from "../lib/copy/holdings.js";
import { dividendsReceivedText } from "../lib/positions.js";
import { DeltaValue } from "./ui/index.js";

export interface DividendsReceivedIndicatorProps {
  /** This instrument's row of `GET /dividends/summary`, `undefined` when it never paid (or the read has not answered). */
  readonly dividends: DividendInstrumentRow | undefined;
  /** The summary's `baseCurrency` — the unit of `grossBase`. */
  readonly currency: string | undefined;
}

/**
 * The dividends a line has paid, beside its realised result
 * (`<RealizedGainsIndicator>`), so a distributing line is not judged on its
 * latent +/− alone.
 *
 * **Gross, and never added to anything.** It is the same figure, from the same
 * read, as the Dividendes screen's per-payer amount — the two must agree to
 * the cent, which is why this neither nets the withholding nor folds the
 * amount into the latent or realised figure next to it.
 *
 * Renders nothing for a line that never paid — the realised indicator's own
 * "present only when there is something to say" rule.
 */
export function DividendsReceivedIndicator({
  dividends,
  currency,
}: DividendsReceivedIndicatorProps) {
  if (dividends === undefined || currency === undefined) return null;
  if (dividends.paymentCount === 0) return null;

  return (
    <p data-testid="holding-dividends-indicator" className="holdings-gains-indicator">
      <span>
        {HOLDINGS_COPY.dividendsReceived} ({dividends.paymentCount}) :{" "}
      </span>
      {/* The realised total beside it is a `<DeltaValue>`; the same component keeps
          the two amounts one size and one green. A dividend is money received. */}
      <DeltaValue
        text={dividendsReceivedText(dividends.grossBase, currency)}
        sign="gain"
        size="sm"
      />
    </p>
  );
}
