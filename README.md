# Portfolio Rebalancer

A personal finance tool for tracking and rebalancing a multi-currency investment portfolio across Binance (USD) and Thndr (EGP) platforms.

![Vite](https://img.shields.io/badge/Vite-8.0-646CFF?style=flat&logo=vite)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.0-38B2AC?style=flat&logo=tailwind-css)

## Features

- **Buy-only rebalancing**: Calculates optimal allocation for new contributions without selling existing holdings
- **Multi-currency support**: Handles USD (Binance) and EGP (Thndr) assets with live FX conversion
- **Live price tracking**: Auto-fetches crypto prices (CoinGecko) and FX rates, with optional Finnhub integration for HLAL
- **Monthly contribution planning**: Enter your monthly investment amount and get a split recommendation
- **Asset selection per contribution**: Pick exactly which assets a given month's contribution should go to (checkboxes, default: all selected) — deselected assets are skipped entirely, and the rest of the contribution is redistributed among the assets you kept selected
- **Custom buy price & purchase fees**: Before confirming a month's purchase, override each asset's buy price (defaults to the live quote) and apply a purchase fee % (defaults to a per-asset value set in `constants/assets.js`) — both flow straight into the recorded holdings and that month's ROI
- **Whole-share purchases for Thndr assets**: BWA, AZG, and MTF are always bought (and held) in whole shares — no fractional Thndr positions
- **FX spread simulation**: Configurable conversion fee (EGP per USD) applied to new contributions
- **ROI tracking**: View returns for your initial investment (month 0) and each monthly contribution, automatically reflecting any purchase fees or custom buy prices applied that month
- **History grouped by month**: The History tab buckets contributions by calendar month for easier scanning
- **Export/Import**: Backup and restore your portfolio data as JSON files
- **Progress tracking**: Visual allocation bars show current vs. target percentages
- **PWA support**: Install as a standalone app with offline caching
- **Local storage**: All data persists locally — no backend required
- **OCR Price Scanner**: Upload screenshots of your trading app to automatically extract stock prices using Tesseract.js OCR

## Portfolio Allocation

| Asset | Name                       | Target | Currency |
| ----- | -------------------------- | ------ | -------- |
| HLAL  | Wahed FTSE USA Shariah ETF | 20%    | USD      |
| XAUT  | Tether Gold                | 10%    | USD      |
| BTC   | Bitcoin                    | 10%    | USD      |
| ETH   | Ethereum                   | 5%     | USD      |
| BWA   | BWA (Thndr)                | 15%    | EGP      |
| AZG   | AZG (Thndr)                | 10%    | EGP      |
| MTF   | MTF (Thndr)                | 15%    | EGP      |
| SAFE  | EGP cash reserve           | 15%    | EGP      |

**Target split**: 45% Binance (USD) / 40% Thndr (EGP) / 15% Safe

Each asset also carries a default purchase `feePercent` (0% unless you edit `src/constants/assets.js`), used as the starting fee when finalizing a monthly purchase. BWA, AZG, and MTF are flagged `wholeSharesOnly`, so they're never bought or held as fractions of a share.

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Installation

```bash
# Clone or navigate to the project directory
cd portfolio-rebalancer

# Install dependencies
npm install

# Start development server
npm run dev
```

Open `http://localhost:5173` (or the next available port) in your browser.

### Available Scripts

| Command            | Description                           |
| ------------------ | ------------------------------------- |
| `npm run dev`      | Start Vite dev server with hot reload |
| `npm run build`    | Create production build               |
| `npm run preview`  | Preview production build locally      |
| `npm run lint`     | Run ESLint                            |
| `npm test`         | Run Vitest tests (watch mode)         |
| `npm run test:run` | Run tests once (CI mode)              |

## How It Works

### Rebalancing Algorithm

The tool uses a **buy-only** strategy that directs new contributions to the most underweight assets among whichever ones you've selected for that month:

1. Calculate current portfolio value in USD (EGP assets converted via FX rate)
2. Determine target value for each asset based on target weights
3. Find the gap between target and current value for each **selected** asset — deselected assets are skipped entirely and never receive part of the contribution
4. Allocate new contribution proportionally to selected assets with positive gaps (underweight)
5. If contribution exceeds total gap, distribute leftover proportionally by target weight, again only among selected assets

This ensures you're always buying what's underweight (among the assets you chose) without ever needing to sell.

### Asset Selection

Before calculating a month's split, a row of checkboxes (one per asset, default: all checked) lets you opt specific assets out of that month's contribution — useful if, say, you only want to top up EGP assets this month and leave Binance alone. Unchecking an asset removes it from both the gap-based and leftover-redistribution math, and it won't show up in the editable allocation tables for that draft.

### Finalizing a Purchase: Buy Price & Fees

After reviewing (and optionally editing) the suggested split, click **"Review & finalize purchase"** to move to a per-asset finalize screen where you can:

- **Override the buy price** — defaults to the asset's current live price, but you can enter the price you actually got filled at
- **Apply a purchase fee %** — defaults to that asset's `feePercent` in `constants/assets.js` (0% out of the box), letting you account for exchange/brokerage commissions

The screen shows the resulting estimated quantity (after the fee, and floored to a whole share for Thndr assets) before you confirm. Cash (SAFE) shows just the fee % and resulting net deposit, since there's no "price" for cash.

These overrides aren't tracked as separate raw inputs — they're folded directly into the month's recorded `prices` (now the price actually paid) and `allocation` (now the net, post-fee amount that became holdings). See **ROI Calculation** below for how that affects returns.

### Whole-Share Constraint (Thndr Assets)

BWA, AZG, and MTF are flagged `wholeSharesOnly` in `ASSET_META`. This means:

- The quantity actually purchased each month is floored to a whole number
- Manual "Qty held" edits for these assets (in onboarding and the Holdings tab) only accept whole numbers
- The estimated-quantity preview while building a draft is also shown as a whole number

### FX Spread (Conversion Fee)

When contributing new money, you can configure an FX spread that simulates real-world currency conversion costs:

- **Default**: 1.25 EGP per USD (typical bank/exchange markup)
- **Applied to**: USD conversions for new contributions only (Binance purchases)
- **Not applied to**: Existing holdings valuation or EGP assets (Thndr/Safe)

For example, if the mid-market rate is 50.00 EGP/USD and your spread is 1.25, new USD purchases use an effective rate of 51.25 EGP/USD — meaning you get slightly less USD for your EGP contribution, reflecting real conversion costs.

### Data Flow

```
Onboarding (Initial Holdings)
       ↓
Capture month 0 snapshot → initialInvestmentEGP
       ↓
User Input (monthly EGP) + asset selection (checkboxes, default: all)
       ↓
computeAllocations() — only selected assets receive gap/leftover allocation
       ↓
┌──────────────────────┐
│  Split Calculation   │
│  USD → Binance       │
│  EGP → Thndr/Safe    │
└──────────────────────┘
       ↓
Edit allocations (optional)
       ↓
Finalize purchase: per-asset buy price (default: live price)
                  + fee % (default: ASSET_META.feePercent)
       ↓
Confirm → fee deducted, qty floored for Thndr assets → Update holdings
       ↓
Log to history: prices = live prices + buy-price overrides
                allocation = net (post-fee) amounts
                monthlyEGP = gross EGP contributed
```

### ROI Calculation

The app tracks ROI for each contribution using a pro-rata allocation method:

1. **Month 0 (Initial Investment)**: When you complete onboarding, your current holdings value is captured as the baseline investment
2. **Each monthly contribution**: A snapshot is stored of the portfolio after that month's contribution, recorded at the price actually paid (live price, or your override) and as the net, post-fee amount that was actually purchased
3. **Current value attribution**: Each contribution's share of the current portfolio is estimated based on its proportion of total invested at that time
4. **ROI calculation**: `(current value - invested) / invested * 100`, where "invested" is the _gross_ EGP you contributed that month

Because "invested" stays gross while what you actually hold reflects the net, fee-adjusted purchase, a purchase fee or a worse-than-market buy price automatically lowers that month's computed ROI — there's no separate fee-tracking step, the math falls out of the numbers already being stored.

### Export/Import Data

**Export**: Click "Export data" in the Holdings tab to download a JSON backup file. The file includes:

- All holdings (quantities and cash values)
- Current prices
- FX rate and spread settings
- Contribution history with snapshots — including the effect of any buy-price overrides and fees, already merged into `prices`/`allocation`
- Initial investment data

Files are named `portfolio-rebalancer-YYYY-MM-DD.json`.

**Import**: Click "Import data" and select a previously exported JSON file. The app validates the file format before loading. Import replaces all current data with the imported data.

Use export to:

- Backup your portfolio before major changes
- Transfer data between devices
- Keep versioned snapshots of your progress

### OCR Price Scanner

Upload screenshots of your trading/markets app to automatically extract EGP stock prices (BWA, AZG, MTF):

1. Click the scan button (header or onboarding screen)
2. Drop a screenshot or click to select
3. Wait for OCR processing (Tesseract.js runs locally in your browser)
4. Review detected prices and edit if needed
5. Apply to update your portfolio prices

**Smart correction**: The scanner auto-corrects OCR misreads — if a detected ticker differs by one character from a known ticker (e.g., "8WA" → "BWA"), it will suggest the correction.

**Privacy**: All OCR processing happens locally in your browser. No images are uploaded to external servers.

**Supported formats**: JPG, PNG, GIF

**Tips for best results**:

- Use clear, high-contrast screenshots
- Ensure ticker symbols and prices are clearly visible
- Avoid screenshots with excessive UI clutter

## Project Structure

```
src/
├── App.jsx                          # Main app with tab navigation
├── components/
│   ├── PoolCard.jsx                 # Asset pool display
│   ├── AllocationTable.jsx          # Contribution editor
│   ├── Onboarding.jsx               # Initial setup wizard
│   ├── AllocBar.jsx                 # Allocation progress bar
│   ├── NumField.jsx                 # Numeric input component
│   ├── Pill.jsx                     # Badge component
│   ├── OverallROISection.jsx        # Overall portfolio ROI display
│   ├── FinalizePurchase.jsx         # Buy-price & fee override step
│   ├── StockScannerModal.jsx        # OCR upload/scan modal
│   └── ReviewScannedPricesModal.jsx # Review and edit scanned prices
├── hooks/
│   └── useRebalancer.js             # State management & persistence
├── utils/
│   ├── allocations.js               # Core rebalancing math (with asset selection)
│   ├── formatters.js                # Display formatting utilities
│   ├── roi.js                       # ROI calculations (month 0 + monthly contributions)
│   ├── historyGrouping.js           # Groups history entries by calendar month
│   └── stockScanner.js              # Browser-based OCR using Tesseract.js
├── constants/
│   ├── assets.js                    # Asset definitions, weights, fee defaults, whole-share flags
│   └── config.js                    # App configuration
├── styles/
│   └── colors.js                    # Color mappings
└── test/
    └── setup.js                     # Test configuration
```

## Testing

The project uses Vitest and React Testing Library for automated tests:

```bash
# Run tests in watch mode
npm test

# Run tests once
npm run test:run
```

Test coverage includes:

- Unit tests for utility functions and allocation math
- Hook tests for state management and persistence
- Component tests for UI rendering and interactions
- OCR tests for ticker/price extraction from text

Asset selection, buy-price/fee overrides, whole-share rounding, and month grouping are implemented but not yet covered by automated tests.

## API Integration

### Live Prices

| Source             | Assets         | Endpoint               |
| ------------------ | -------------- | ---------------------- |
| CoinGecko          | BTC, ETH, XAUT | `/api/v3/simple/price` |
| Finnhub (optional) | HLAL           | `/api/v1/quote`        |
| open.er-api.com    | FX rates       | `/v6/latest/USD`       |

### Optional: Finnhub API Key

Get a free API key at [finnhub.io](https://finnhub.io) to enable live exchange prices fetching. Enter your key in the Settings section.

## PWA Features

This app is a Progressive Web App:

- **Installable**: Add to home screen from browser menu
- **Offline support**: Cached assets work without internet
- **Auto-update**: Service worker updates on new deployments

## Tech Stack

- **React 19** — UI framework
- **Vite 8** — Build tool and dev server
- **Tailwind CSS 4** — Styling
- **Lucide React** — Icons
- **Vite PWA Plugin** — Service worker generation
- **Vitest** — Testing framework
- **Testing Library** — Component testing utilities
- **Tesseract.js** — Browser-based OCR for price scanning

## License

MIT
