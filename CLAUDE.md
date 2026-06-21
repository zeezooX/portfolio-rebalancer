# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Portfolio Rebalancer is a React + Vite PWA for tracking and rebalancing a multi-currency investment portfolio across Binance (USD) and Thndr (EGP) platforms. Uses a buy-only rebalancing strategy that directs contributions to the most underweight assets, with per-asset opt-out, customizable buy prices/fees at purchase time, and a whole-share constraint for Thndr assets.

## Commands

```bash
npm run dev      # Start dev server (Vite, port auto-selected)
npm run build    # Production build
npm run preview  # Preview production build
npm run lint     # ESLint
npm test         # Run Vitest tests (watch mode)
npm run test:run # Run tests once
```

## Architecture

**File structure:**

```
src/
├── App.jsx                          # Main app shell, tab routing, composition
├── components/
│   ├── PoolCard.jsx                 # Pool display with assets
│   ├── AllocationTable.jsx          # Draft allocation editor (floors qty preview for whole-share assets)
│   ├── Onboarding.jsx               # Setup wizard
│   ├── AllocBar.jsx                 # Allocation progress bar
│   ├── NumField.jsx                 # Numeric input (rounds to whole numbers when decimals=0)
│   ├── Pill.jsx                     # Badge component
│   ├── OverallROISection.jsx        # Overall portfolio ROI display
│   ├── FinalizePurchase.jsx         # Buy-price & fee override step shown before confirming a month
│   ├── StockScannerModal.jsx        # OCR modal for scanning stock prices from screenshots
│   └── ReviewScannedPricesModal.jsx # Review and edit scanned prices before applying
├── hooks/
│   └── useRebalancer.js             # State management & localStorage persistence
├── utils/
│   ├── allocations.js               # computeAllocations (supports per-asset selection), emptyHoldings, emptyPrices
│   ├── formatters.js                # n, fmtMoney, fmtQty, fmtPct
│   ├── roi.js                       # ROI calculations (calculateCurrentValue, calculateOverallROI, calculateROIForMonth)
│   ├── historyGrouping.js           # groupHistoryByMonth — buckets history entries by calendar month
│   └── stockScanner.js              # Browser-based OCR for extracting stock prices from screenshots (Tesseract.js)
├── constants/
│   ├── assets.js                    # ORDER, ASSET_META (incl. wholeSharesOnly, feePercent), USD_POOL, EGP_POOL
│   └── config.js                    # STORAGE_KEY, DEFAULT_FX_RATE
└── styles/
    └── colors.js                    # colorClasses mapping
```

**State management**: `useRebalancer` hook with LocalStorage-backed persistence (`rebalancer-state-v1`), auto-saves with 500ms debounce. Tracks holdings, prices, FX rate, FX spread (conversion fee), contribution history, and initial investment snapshot.

In-progress monthly-contribution UI state — `selectedAssets`, `finalizing`, `buyPrices`, `assetFees` — lives as local `useState` in `App.jsx`, not in the hook. It's transient, per-transaction state that isn't persisted across reloads; only the final, confirmed result is written into `history` via `applyMonth`.

**Data flow**:

1. User enters initial holdings during onboarding → captured as month 0 snapshot
2. User enters monthly EGP contribution and optionally deselects assets they don't want this contribution to touch (checkboxes, default: all selected)
3. `computeAllocations()` uses effective FX rate (mid rate + spread) to convert EGP to USD for new contributions, and only distributes gap-based + leftover allocation across selected assets
4. Allocation suggestions distributed proportionally to fill gaps; user can edit suggested amounts (`AllocationTable`, filtered to selected assets only)
5. User proceeds to **Finalize purchase** (`FinalizePurchase.jsx`): for each asset with a nonzero allocation, they can override the buy price (defaults to the current live price) and a purchase fee % (defaults to that asset's `feePercent` in `ASSET_META`, or 0)
6. On confirm, `applyMonth()`:
   - Deducts the fee from each asset's allocated amount to get a _net_ amount
   - Computes quantity bought as `netAmount / buyPrice` (or adds `netAmount` directly to the EGP cash balance for SAFE)
   - Floors the quantity to a whole number for any asset flagged `wholeSharesOnly` (BWA, AZG, MTF — Thndr doesn't support fractional shares)
   - Updates holdings, and logs the month to history (see **ROI Tracking** below for how the snapshot stores buy price/fee effects)

**Asset selection**: `computeAllocations(holdings, prices, egpPerUsd, contributionEGP, fxSpread, selectedAssets)` takes an optional `selectedAssets` map (`{ [symbol]: boolean }`, default `null` = everything selected). A symbol is treated as selected unless explicitly set to `false`. Unselected assets get zero gap-based allocation and are excluded from leftover proportional redistribution, so a deselected asset never receives any part of that month's contribution.

**Purchase finalization (buy price & fees)**: `applyMonth(monthlyEGP, draft, holdings, prices, egpPerUsd, options)` accepts `options.buyPrices` (per-symbol purchase price override) and `options.feePercents` (per-symbol fee %, falling back to `ASSET_META[sym].feePercent`, then 0). These are **not** stored as separate fields on the history entry — they're folded directly into the existing ones:

- `history[i].prices` = `{ ...livePrices, ...buyPrices }` — the recorded price for a purchased symbol is whatever was actually paid, not the live quote
- `history[i].allocation` = the _net_ (post-fee) amount per symbol that actually became holdings, not the gross drafted amount
- `history[i].monthlyEGP` stays the _gross_ EGP contributed (what actually left the wallet) — this remains the ROI denominator

  Because `monthlyEGP` is gross while `allocation`/holdings reflect the net, fee-adjusted (and possibly differently-priced) purchase, a fee or an unfavorable buy price directly reduces that month's ROI — there's no separate "fees" field to read; the gap between what was put in and what was actually bought tells the story.

**Whole-share constraint**: Any asset with `ASSET_META[sym].wholeSharesOnly === true` (currently BWA, AZG, MTF) can't be bought or held fractionally:

- `applyMonth` floors the computed purchase quantity
- `NumField` rounds to the nearest integer on blur when `decimals={0}`
- "Qty held" inputs in `Onboarding.jsx` / `PoolCard.jsx` use `decimals={0}` for these assets
- The estimated-quantity preview in `AllocationTable.jsx` is floored and shown with 0 decimals

**OCR Scanner flow**:

1. User opens scanner modal → Tesseract.js lazy-loads (progress indicator shown)
2. User uploads screenshot → Canvas preprocessing (grayscale, contrast, scale)
3. OCR runs → text parsed for ticker/price patterns using regex
4. Results shown in review modal with auto-correction for misreads
5. User edits prices if needed → Apply → updates `prices` state for EGP assets

**FX Spread (Conversion Fee)**: A configurable spread (default: 1.25 EGP/USD) is added to the mid-market FX rate when calculating USD conversions for new contributions. This simulates real-world currency conversion fees. The spread only affects new money going into USD assets (Binance), not the valuation of existing EGP holdings.

**Export/Import**: Users can export their data to a JSON file (downloaded with date-stamped filename) and import it back. The exported file includes all holdings, prices, FX settings, contribution history, and initial investment snapshot. Since buy-price overrides and fees are merged into `history[i].prices` / `history[i].allocation` at purchase time rather than kept as raw inputs, the export already captures their effect — there's nothing extra to import/export for them. Import validates the file format before loading.

**ROI Tracking**:

- **Month 0 (Initial Investment)**: When onboarding completes, the current holdings value is captured as `initialHoldingsSnapshot` with `initialInvestmentEGP`. This is treated as the baseline investment.
- **Monthly contributions**: Each history entry stores a `holdingsSnapshot` of the portfolio after that month's contribution, plus the merged `prices` and net `allocation` described above.
- The `roi.js` utilities calculate:
  - Overall portfolio ROI: total gain/loss vs. total invested (initial + all contributions)
  - Per-month ROI: portion of current value attributable to each contribution (including initial). Because `allocation` is net-of-fee and `monthlyEGP` is gross, purchase fees and custom buy prices flow straight into this with no dedicated fee-handling code in `roi.js` itself.

**History grouping**: The History tab groups contribution entries by calendar month using `groupHistoryByMonth()` (`utils/historyGrouping.js`), showing a month header (with that month's total EGP added) above the individual contribution rows. Each grouped entry retains its original index into the flat `history` array (`idx`), since `calculateROIForMonth` indexes into `history` directly — grouping/sorting never changes which `history[idx]` an entry refers to.

**Key dependencies**: React 19, Tailwind v4, Tesseract.js, Lucide icons, Vite PWA plugin (offline caching for CoinGecko, Finnhub, FX API).

**Asset configuration**: `ASSET_META` defines 8 assets (HLAL, XAUT, BTC, ETH, BWA, AZG, MTF, SAFE) with target weights, currencies, live price sources, and two purchase-related flags:

- `wholeSharesOnly: true` — BWA, AZG, MTF (Thndr); fractional shares aren't allowed
- `feePercent` — default purchase fee % for the asset (`0` unless edited); used as the starting value when finalizing a purchase, and as the fallback inside `applyMonth` if no override is passed

**OCR Price Scanner**: Tesseract.js-based scanner for extracting EGP stock prices from screenshots. Key features:

- Lazy-loaded to avoid blocking initial page load (shows "Loading scanner..." on first open)
- Canvas API preprocessing (grayscale, contrast enhancement, 2x scaling)
- Regex-based parsing for ticker/price extraction
- Auto-correction for OCR misreads (e.g., "8WA" → "BWA" if differs by one character)
- Two-stage flow: Scan modal → Review modal → Apply prices
- Known tickers: AZG, BWA, MTF, SAFE, HLAL, XAUT, BTC, ETH

## Testing

**Test structure:**

```
src/
├── test/
│   └── setup.js                     # Test setup (jest-dom matchers)
├── utils/__tests__/
│   ├── formatters.test.js           # Formatter utility tests
│   └── allocations.test.js          # Rebalancing math tests
├── hooks/__tests__/
│   └── useRebalancer.test.js        # Hook state management tests
└── components/__tests__/
    ├── Pill.test.jsx                # Pill component tests
    ├── AllocBar.test.jsx            # Progress bar tests
    └── NumField.test.jsx            # Numeric input tests
```

**Test coverage:**

- Unit tests: `formatters.js`, `allocations.js` (pure functions)
- Hook tests: `useRebalancer` (state, persistence, actions)
- Component tests: Presentational components (rendering, interactions)
- OCR tests: `stockScanner.test.js` (ticker/price extraction from OCR text)

**Mocking**: `fetch` is mocked in hook tests to prevent network calls. Tests use `@testing-library/react` for rendering and `vi.waitFor` for async state updates.

**Known gaps**: `allocations.test.js` doesn't exercise the `selectedAssets` parameter, and `useRebalancer.test.js`'s `applyMonth` test doesn't pass an `options` object (so the buy-price override, fee deduction, and whole-share-rounding paths are only exercised manually). `FinalizePurchase.jsx`, `historyGrouping.js`, and the asset-selection checkboxes in `App.jsx` have no automated tests yet — worth adding before relying on them in CI.
