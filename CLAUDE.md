# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Portfolio Rebalancer is a React + Vite PWA for tracking and rebalancing a multi-currency investment portfolio across Binance (USD) and Thndr (EGP) platforms. Uses a buy-only rebalancing strategy that directs contributions to the most underweight assets.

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
│   ├── AllocationTable.jsx          # Draft allocation editor
│   ├── Onboarding.jsx               # Setup wizard
│   ├── AllocBar.jsx                 # Allocation progress bar
│   ├── NumField.jsx                 # Numeric input
│   ├── Pill.jsx                     # Badge component
│   ├── OverallROISection.jsx        # Overall portfolio ROI display
│   ├── StockScannerModal.jsx        # OCR modal for scanning stock prices from screenshots
│   └── ReviewScannedPricesModal.jsx # Review and edit scanned prices before applying
├── hooks/
│   └── useRebalancer.js             # State management & localStorage persistence
├── utils/
│   ├── allocations.js               # computeAllocations, emptyHoldings, emptyPrices
│   ├── formatters.js                # n, fmtMoney, fmtQty, fmtPct
│   ├── roi.js                       # ROI calculations (calculateCurrentValue, calculateOverallROI, calculateROIForMonth)
│   └── stockScanner.js              # Browser-based OCR for extracting stock prices from screenshots (Tesseract.js)
├── constants/
│   ├── assets.js                    # ORDER, ASSET_META, USD_POOL, EGP_POOL
│   └── config.js                    # STORAGE_KEY, DEFAULT_FX_RATE
└── styles/
    └── colors.js                    # colorClasses mapping
```

**State management**: `useRebalancer` hook with LocalStorage-backed persistence (`rebalancer-state-v1`), auto-saves with 500ms debounce. Tracks holdings, prices, FX rate, FX spread (conversion fee), contribution history, and initial investment snapshot.

**Data flow**:

1. User enters initial holdings during onboarding → captured as month 0 snapshot
2. User enters monthly EGP contribution
3. `computeAllocations()` uses effective FX rate (mid rate + spread) to convert EGP to USD for new contributions
4. Allocation suggestions distributed proportionally to fill gaps
5. User can edit suggestions before confirming
6. Holdings updated, month logged to history (with `holdingsSnapshot` for ROI tracking)

**OCR Scanner flow**:

1. User opens scanner modal → Tesseract.js lazy-loads (progress indicator shown)
2. User uploads screenshot → Canvas preprocessing (grayscale, contrast, scale)
3. OCR runs → text parsed for ticker/price patterns using regex
4. Results shown in review modal with auto-correction for misreads
5. User edits prices if needed → Apply → updates `prices` state for EGP assets

**FX Spread (Conversion Fee)**: A configurable spread (default: 1 EGP/USD) is added to the mid-market FX rate when calculating USD conversions for new contributions. This simulates real-world currency conversion fees. The spread only affects new money going into USD assets (Binance), not the valuation of existing EGP holdings.

**Export/Import**: Users can export their data to a JSON file (downloaded with date-stamped filename) and import it back. The exported file includes all holdings, prices, FX settings, contribution history, and initial investment snapshot. Import validates the file format before loading.

**ROI Tracking**:

- **Month 0 (Initial Investment)**: When onboarding completes, the current holdings value is captured as `initialHoldingsSnapshot` with `initialInvestmentEGP`. This is treated as the baseline investment.
- **Monthly contributions**: Each history entry stores a `holdingsSnapshot` of the portfolio after that month's contribution.
- The `roi.js` utilities calculate:
  - Overall portfolio ROI: total gain/loss vs. total invested (initial + all contributions)
  - Per-month ROI: portion of current value attributable to each contribution (including initial)

**Key dependencies**: React 19, Tailwind v4, Tesseract.js, Lucide icons, Vite PWA plugin (offline caching for CoinGecko, Finnhub, FX API).

**Asset configuration**: `ASSET_META` defines 8 assets (HLAL, XAUT, BTC, ETH, BWA, AZG, MTF, SAFE) with target weights, currencies, and live price sources.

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
