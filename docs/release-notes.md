# Release notes

User-facing changes that someone running a Kerdial instance needs to know about: new behaviour, anything
that needs a decision or a manual step, and breaking changes. Each release on GitHub carries its section
from this file above the generated list of changes.

---

## v0.5.5

### « Activité », redrawn like the Positions screen

**The journal, by month.** Transactions sit under month headers that carry the number of operations and
the month's volume. Each line reads on two rows: the instrument (or « Espèces » for a cash operation),
then the kind in colour with quantity × price. Portfolio and fees keep their own columns.

**The net amount.** The amount of a line is now what actually left or reached the account: fees and
taxes added to a purchase, a withdrawal or a fee; fees and withholding taken off a sale, a dividend,
an interest or a deposit. When it differs from the gross, the gross is written under it. Kinds with no
cash movement of their own (transfers of securities, exchanges, free shares) keep their gross figure.

**The detail beside the list.** On desktop, clicking a line opens its detail in a pane docked beside
the journal, with the same slide as on Positions; the list stays usable and the open line is marked.
The pane starts with the net amount paid or received. « Modifier » edits in place, in the same pane,
instead of opening a second dialog. On a phone the detail is a sheet that rises from the bottom, and the
journal is a compact list with the same month headers; its quick filters live in « Filtres ».

**Recording a transaction.** The new-transaction pane uses the same slide. Its pinned bar shows the net
amount the operation will move, and has a second button, « Enregistrer et continuer », that saves and
keeps the pane open with the same kind, portfolio, date, currency and cash account — for keying in a
statement.

**Exchange fields.** As soon as the transaction's currency differs from the reference currency, or the
cash account is in another currency, a « Change » block appears in the main form with the rate and the
settled amount — it is no longer hidden under « Plus d'options ». When editing such a transaction the
pane shows the rate applied and a « Corriger le change » button.

No manual step.

## v0.5.4

### « Clôturées » and « Répartition » on a phone

The two other tabs of the Positions screen follow the open lines' phone layout.

**« Clôturées ».** A summary first — what the closed lines realised in all, with its rate on the cost
sold, then gains and losses side by side. Under it, one line per closed instrument on two rows of text:
name, class and the day of its last sale; result and return. Tap a line and a sheet slides up with the
cost sold, the native result, the currency part, the itemised sales and the two actions (open the
instrument, see its transactions). The large cards are gone.

**« Répartition ».** The map is drawn taller than wide, so a tile on a narrow screen is big enough to
carry a name. Tapping a tile opens that line's detail sheet — the same one as on the open lines —
instead of leaving for the instrument's screen; the sheet has the link to it. Under the bar, one row per
asset class with its share, its value and its latent gain or loss.

Desktop is unchanged.

No manual step.

## v0.5.3

### « Positions » on a phone: compact lines and a detail sheet

The phone layout of the Positions screen catches up with the desktop one.

**A shorter summary.** The total value with the top-five concentration beside it, then four tiles two by
two: today's move, the latent gain or loss, what the open lines have already realised, and the gross
dividends they have paid.

**Lines grouped by asset class, two rows of text each.** The same groups as on desktop — one card per
class with its weight bar, its share and its value, heaviest first, cash last. A line states its name,
weight and day's move on the left, its value and latent gain or loss on the right. The large cards are
gone, so a screen shows several lines instead of one or two. The sort control now offers the same
five keys as the desktop columns, and sorts inside each class.

**A detail sheet that slides up.** Tap a line and its detail rises from the bottom of the screen: current
price, quantity, average price, cost, value, weight, latent and realised result, dividends, and the
actions — open the instrument, see its transactions, add a transaction, enter a price by hand when the
instrument needs one. Close it with the cross or a tap outside; it slides back down. With "reduce motion" set, it appears and disappears without the slide.

A single portfolio's own Positions tab keeps its cards.

No manual step.

## v0.5.2

### « Positions », by asset class, with a detail panel

The Positions screen is laid out again, on the same ideas as the dashboard and the Performance screen.

**One summary card.** The total value, then one tile per answer: today's move, the latent gain or loss
(with its percentage and the amount invested), what the open lines have already realised through sales,
the gross dividends they have paid, and the weight of the five biggest lines.

**Lines grouped by asset class** (desktop). One card per class — its weight as a bar, its share and its
value — heaviest class first, cash last. Each row is deliberately light: weight, value, the day's move,
latent gain or loss, realised result and dividends. The columns sort inside each class.

**A detail panel that slides in.** Quantity, average price, current price and cost are no longer columns.
Click a row and its panel slides in beside the table with all of them, plus the actions that used to sit
at the end of the row: open the instrument, see its transactions, add a transaction, enter a price by
hand when the instrument needs one. Click the row again, press the cross or Escape, and it slides back
out. The panel stays in view while a long list scrolls. On a narrower window the table gives up its
realised and dividends columns while the panel is open; both figures are in the panel. With "reduce
motion" set in the operating system, the panel appears and disappears without the slide.

Opening a line makes no request: the panel shows what the screen already loaded.

**Unchanged:** the « Clôturées » and « Répartition » tabs, the phone layout below the desktop breakpoint
(stacked cards, which already carry every figure and action), and a single portfolio's own screen, which
keeps the dense table.

No manual step.

## v0.5.1

### « Performance », on three questions

The Performance screen is laid out again, in the order the questions come.

**Combien ai-je gagné ?** The gain over the selected period, in your base currency, as the large figure.
Under it, one bar: the value at the start of the period, what you paid in (or took out), and what the
money earned (or lost). The three add up to the value at the end. The value curve against the capital
invested follows.

**À quel rythme ?** The time-weighted return as the large figure, the money-weighted return and the
number of positive months under it, and the return per day, week, month or year as bars.

**Avec quelles secousses ?** The deepest fall from a high over the period, the worst and the best month,
and a chart of how far the portfolio sat below its last high, day by day. The line under the chart says
when the deepest fall began, when it bottomed, and whether the high has been regained.

« Comment ces chiffres sont calculés » is now a few lines at the bottom of the screen.

**Three things read differently from before.**

- **The return per period no longer counts a deposit as a gain.** Each bar is now computed with the
  deposits and withdrawals of the period taken out, as the time-weighted return is. A month in which you
  paid money in will show a different, smaller figure than it did. The falls are measured the same way.
- **The tables are closed by default.** Each sits under its chart, behind « Voir le tableau ».
- **The value chart no longer starts at zero.** Its axis covers the range the value moved in; the bar
  above it shows the true proportions.

This is a display change only. The AI-assistant tools and the export are unchanged.

No manual step.

## v0.5.0

### A lighter « Aperçu »

The three cards at the top of the overview are redrawn. The figures are the same; how they are laid out
is not.

**Value and performance.** The value chart now spans the whole card, under the total. Below it, one tile
per indicator: the day's change with a small curve of the last thirty points, the gain on invested
capital, the latent +/−, TWR (with MWR and the period under it) and « Liquidités » with its share of
the total. The percentage is the large figure on each tile, the amount is under it, and a tile is tinted
green or red by its sign.

The small marks beside each figure (« M » for a price entered by hand, the clock for a delayed quote, the
pin for a pinned exchange rate) are gone from this card. What they said is now stated once, on the line
at the bottom of the card: delayed quotes, how many prices were entered by hand, how many are out of date,
a pinned rate. A figure that rests on an out-of-date price keeps its orange colour.

« Gain sur capital investi » is the value less the net capital invested at the last point of the chart.
It is a cumulative figure, not a return over the selected period.

**Répartition des positions.** A thin ring coloured by asset class, with the invested share in its
centre. The list beside it names the largest positions with their share and value; the rest fold into one
line. Cash is no longer an arc of the ring: it is stated under the list.

**Exposition.** One breakdown at a time, behind three tabs: « Type », « Pays », « Secteur ». Each is a
ranked list of thin bars with its percentage.

This is a display change only. The AI-assistant tools and the export are unchanged.

No manual step.

## v0.4.3

### Dividends received, on each position

On the « Positions » screen and on a portfolio's « Positions » tab, a line that has paid dividends now
shows « Dividendes bruts perçus », with the number of payments, under the row and next to the realised
result. A distributing share, fund or SCPI is no longer judged on its latent +/− alone.

The amount is the gross total since the first payment, the same figure the « Dividendes » screen shows
for that instrument: withholding tax is not deducted. On a portfolio's tab it counts that portfolio's
payments only. It is shown beside the latent and realised figures and is not added to either.

A line that never paid a dividend shows nothing.

This is a display change only. The AI-assistant tools and the export are unchanged.

No manual step.

## v0.4.2

### Sector and country bars: securities only

On the dashboard's « Exposition » card, the « Pays » and « Secteur » bars now break down your shares,
ETFs and funds only, and each adds up to 100 % of those. Cash, crypto-assets and SCPI are no longer on
these two bars: they stay on the « Type » bar, which still shows the whole portfolio. A percentage on
« Pays » or « Secteur » is therefore a share of your securities, not of the portfolio, and the bars'
titles say so (« Pays · actions, ETF et fonds »). With no share, ETF or fund held, a line says so in
place of the bars.

The sentences under the bars are gone: the one stating which country was used (registered office,
listing country or weights) and the one flagging weights entered by hand.

This is a display change only. The AI-assistant tools are unchanged: `get_allocation` still breaks down
the whole portfolio, cash and crypto-assets included, so its percentages by sector and by country no
longer match the dashboard's.

No manual step.

## v0.4.1

### Shorter exposure bars

On the dashboard's « Exposition » card, the « Pays » and « Secteur » bars no longer list every country or
sector. With more than six, the five largest are named and the rest is summed into « Autres »; with six
or fewer, all are named. Crypto-assets now show as their own « Crypto » segment there instead of counting
as « Non classé »: a sector or a country says nothing of them, so « Non classé » is now only what is
really left to classify. The percentages are unchanged, and each bar still adds up to the whole portfolio.

This is a display change only. The AI-assistant tools and the export are unchanged: `get_allocation`
still returns every sector and country, and still counts crypto-assets in `UNCLASSIFIED`.

No manual step.

## v0.4.0

### Sector and country weights for ETFs, funds and SCPI

An ETF or a fund is rarely in one sector or one country. You can now enter, by hand, how it splits: in the
instrument's « Modifier » dialog, « Pondérations par secteur » and « Pondérations par pays » take several
rows, each a sector or a country and a percentage. ETFs and funds take both; an SCPI takes countries only;
shares, crypto-assets and indices take none (a share keeps its single sector and domicile). Each weight is
above 0 and at most 100 with at most two decimals, a sector or country appears once, and the total is at
most 100. Whatever is left below 100 % stays « Non classé »: the weights are never scaled up to 100.
Countries are picked from a searchable list of country names in French, which « Pays du siège social »
now uses too.

The exposure breakdown by sector and by country splits a weighted instrument's value across its weights.
Cash now shows as its own « Liquidités » segment there, and a note says when some figures come from
weights you entered by hand. Weights are always yours: Kerdial does not fetch them from a data provider.
The instruments list and the instrument's page show the weights too.

A single sector on an ETF or a fund now counts as that sector at 100 %. The database migration applied
on upgrade converts the ETFs and funds that already had a sector accordingly: until now they counted as
« Non classé » in the breakdown by sector, and now they count in their sector. No manual step.

**AI assistants.** `get_allocation` with `by=sector` or `by=country` applies the same weights, and a
weighted holding counts in each of its buckets in `holdingCount`. The country `basis` gains a fifth
value, `WEIGHTED`, next to `DOMICILE`, `LISTING`, `MIXED` and `NONE`: a client that switches on `basis`
must handle it. `get_holdings` relays each position's `sectorWeights` and `countryWeights`. See
[docs/mcp.md](mcp.md).

**Export and import.** The catalogue export (JSON) carries the weights, as the optional keys
`sectorWeights` and `countryWeights` on an instrument; the format version does not change, and an ETF or
a fund is no longer exported with a `sectorCode`. A file exported by this version and imported into an
older version of Kerdial is imported except for each instrument that carries weights: that instrument
alone is rejected (`MALFORMED_VALUE`, « Unrecognized key »), together with its hand-entered prices, its
icon and its watchlist row, and the other instruments import normally. The details are in
[import-export-format.md](import-export-format.md).

## v0.3.0

### Read-only access for AI assistants

You can now let an AI assistant such as Claude Code or Claude Desktop read your portfolios and answer
questions about your holdings, returns, allocation, transactions, dividends, cash and watchlist. In
« Mon compte », the new card « Accès pour assistants IA » creates a personal access token (your current
password is asked; 90-day expiry by default, up to 10 active tokens each); a small MCP server, built from
this repository and run on your own computer, gives the assistant eight read-only tools and five
ready-made prompts. [docs/mcp.md](mcp.md) explains the set-up step by step.

It is off until you create a token. A token can only read portfolio data — all of the household's, not
only yours — and cannot change anything, export, import or reach the administration. Be aware that
whatever the assistant reads leaves your instance and is sent to the assistant's provider under its own
terms; revoking a token stops further access but cannot recall what was sent. Changing your password, or
an administrator resetting it, revokes all your tokens. Kerdial still gives no investment advice: the
tools return facts, and any analysis is the assistant's.

Each token is limited to 60 requests a minute, and failed token attempts are throttled per client
address; a valid token is never refused by that throttle. If your instance sits behind a reverse proxy,
set `TRUST_PROXY` as the [runbook](deploy-runbook.md#1-exposure-api_bind-and-trust_proxy) describes, or
every client shares the proxy's address and one client's failed attempts count against everyone's.
Only an `Authorization: Bearer` header carrying a Kerdial token (`kdl_pat_…`) is read as a token: a
proxy that forwards its own `Basic` or `Bearer` sign-in header keeps working with browser sessions as
before.

The API also gains a read endpoint, `GET /api/v1/portfolios/allocation?by=` (and
`/portfolios/{id}/allocation?by=`), which splits the current value by instrument, currency, kind, sector
or country, with shares that add up to exactly 100 %.

The database migration applied on upgrade adds the access-token table and changes nothing else. No
manual step.

## v0.2.1

### Cash balances match the bank to the cent

A cash balance is now the sum of movements each settled to the cent (to the currency's own precision,
rounding half up), as a broker settles them. Until now, a trade in a foreign currency settled in a euro
account was carried with all the decimals of `amount × rate`, and only the total was rounded, so after
many trades the balance could drift a few cents away from the bank statement. Quantities, prices and rates
keep their full precision; only the cash movement is rounded. Your transactions are not modified.

The database migration applied on upgrade re-rounds the cash movements already recorded and rebuilds the
balances; the daily value history is recomputed on the next visit. No manual step.

## v0.2.0

### Breaking: upgrading from 0.1.x

The deployed stack is renamed from `portfolio` to `kerdial`: the Docker Compose project, its containers,
its database volume and the default database name. A 0.1.x installation that simply pulls the new compose
file and runs `docker compose up` starts on a **new, empty database** and shows the first-run setup
screen. Your data is not deleted — it is still in the old volume — but it has to be moved across once.

Before upgrading, follow
[Upgrading from 0.1.x (portfolio stack) to 0.2.0](deploy-runbook.md#upgrading-from-01x-portfolio-stack-to-020)
in the deployment runbook (it applies to a Synology NAS as well). Do not complete the first-run setup on the
empty instance. New installations are not affected.

### First public release

Kerdial is a self-hosted portfolio tracker for European investors, published under the AGPL-3.0. It runs as
a single Docker image (`kerdial/kerdial` on Docker Hub) with PostgreSQL, on a PC, a server or a Synology
NAS. The interface is in French.

What it does:

- **Portfolios and transactions.** Several portfolios, valued separately and together. Buys, sells,
  deposits, withdrawals, dividends, reinvested dividends, share distributions, interest on cash, portfolio
  fees, currency exchanges, and transfers of a holding between portfolios. Fees and taxes can be itemised
  per transaction, and a dividend records its withholding tax with the net amount computed.
- **Instruments.** Shares, ETFs, funds (including French OPCVM), crypto-assets and SCPI. Prices come
  automatically from Yahoo Finance; anything no provider covers can be priced by hand.
- **Currencies.** Multi-currency holdings and cash accounts, with ECB exchange rates and the option to pin
  the rate actually applied to a transaction.
- **Cash.** Each portfolio's cash balances count in its value, its allocation and its returns.
- **Figures you can trust.** Exact decimal arithmetic throughout, French weighted-average cost (PMP),
  time-weighted (TWR) and money-weighted (XIRR) returns, and every figure marked as live, manual or carried
  forward so you can see whether it is fresh.
- **Screens.** An overview with a value-and-invested-capital chart and an allocation chart, positions, a
  performance screen that can isolate one portfolio, dividend and activity calendars, and a watchlist.
- **Import and export.** Import a Portfolio Performance CSV export. Export all your data to two files —
  an instrument catalogue (JSON) and a transaction list (CSV) — and import them back; the format is
  documented in [import-export-format.md](import-export-format.md).
- **Several users, one instance.** The first account is created on a setup screen; further accounts are
  created by that administrator for the other members of the household, who see and manage the same
  portfolios.
- **Phone-friendly.** Usable at phone width and installable as a progressive web app.
