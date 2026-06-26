import { useState } from 'react';

import { AlertCircle, Check, Scan, X } from 'lucide-react';

import { ASSET_META, EGP_POOL } from '../constants/assets';

/**
 * ReviewScannedPricesModal component
 *
 * Allows users to review and modify scanned stock prices before applying them.
 */
export function ReviewScannedPricesModal({
  isOpen,
  scannedPrices,
  onUpdatePrice,
  onApply,
  onClose,
}) {
  const [errors, setErrors] = useState({});

  if (!isOpen) return null;

  const egpTickers = EGP_POOL.filter((ticker) => ticker !== 'SAFE'); // Exclude SAFE from scanned prices

  // Check if two tickers differ by exactly one character
  const differsByOneChar = (a, b) => {
    if (a.length !== b.length) return false;
    let diffCount = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) diffCount++;
      if (diffCount > 1) return false;
    }
    return diffCount === 1;
  };

  // First, get directly relevant prices
  const relevantPrices = scannedPrices.filter((p) => egpTickers.includes(p.ticker));

  // Then, check irrelevant stocks that might be OCR misreads of known tickers
  const correctedPrices = scannedPrices
    .filter((p) => !egpTickers.includes(p.ticker))
    .map((p) => {
      const match = egpTickers.find((ticker) => differsByOneChar(p.ticker, ticker));
      if (match && !relevantPrices.some((r) => r.ticker === match)) {
        return { ...p, ticker: match, correctedFrom: p.ticker };
      }
      return null;
    })
    .filter(Boolean);

  // Combine and deduplicate by ticker
  const allPrices = [...relevantPrices, ...correctedPrices].reduce((acc, p) => {
    if (!acc.some((a) => a.ticker === p.ticker)) {
      acc.push(p);
    }
    return acc;
  }, []);

  const validatePrice = (ticker, price) => {
    if (!price || price <= 0) {
      return 'Price must be greater than 0';
    }
    if (price > 1000000) {
      return 'Price seems too high';
    }
    // Check if price is significantly different from current
    const current = scannedPrices.find((p) => p.ticker === ticker)?.currentPrice;
    if (current && current > 0) {
      const change = Math.abs(price - current) / current;
      if (change > 0.5) {
        return 'Price differs significantly from current';
      }
    }
    return null;
  };

  const handleApply = () => {
    // Validate all prices
    const newErrors = {};
    let hasErrors = false;

    allPrices.forEach(({ ticker, price }) => {
      const error = validatePrice(ticker, price);
      if (error) {
        newErrors[ticker] = error;
        hasErrors = true;
      }
    });

    if (hasErrors) {
      setErrors(newErrors);
      return;
    }

    onApply(allPrices);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="mx-4 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-gray-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-700 p-6">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-white">
            <Scan className="h-6 w-6 text-emerald-400" />
            Review Scanned Prices
          </h2>
          <button onClick={onClose} className="rounded-lg p-2 transition-colors hover:bg-gray-800">
            <X className="h-5 w-5 text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-4 p-6">
          {allPrices.length === 0 ? (
            <div className="py-8 text-center">
              <AlertCircle className="mx-auto mb-3 h-12 w-12 text-amber-400" />
              <p className="font-medium text-gray-300">No EGP stock prices detected</p>
              <p className="mt-2 text-sm text-gray-500">
                The scanner couldn't find prices for {egpTickers.slice(0, -1).join(', ')}
                {egpTickers.length > 1 ? ', or ' + egpTickers[egpTickers.length - 1] : ''}.
              </p>
              <button
                onClick={onClose}
                className="mt-4 rounded-lg bg-gray-800 px-4 py-2 text-sm transition-colors hover:bg-gray-700"
              >
                Close
              </button>
            </div>
          ) : (
            <>
              <p className="text-sm text-gray-400">
                Review and adjust the scanned prices before applying them to your portfolio.
              </p>

              <div className="divide-y divide-gray-700 rounded-lg bg-gray-800">
                {allPrices.map((result, idx) => {
                  const asset = ASSET_META[result.ticker];
                  const error = errors[result.ticker];

                  return (
                    <div
                      key={idx}
                      className={`p-4 first:rounded-t-lg last:rounded-b-lg ${error ? 'bg-rose-500/10' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-emerald-400">
                              {result.ticker}
                            </span>
                            {result.correctedFrom && (
                              <span className="text-xs text-gray-500">
                                (detected: {result.correctedFrom})
                              </span>
                            )}
                            {error && <AlertCircle className="h-4 w-4 text-rose-400" />}
                          </div>
                          <p className="mt-0.5 text-xs text-gray-500">
                            {asset?.name || result.ticker}
                          </p>
                          {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
                        </div>
                        <div className="flex items-center gap-3">
                          <div>
                            <label className="mb-1 block text-xs text-gray-500">Current</label>
                            <span className="font-mono text-sm text-gray-400">
                              E£{result.currentPrice?.toFixed(5) || '0.00000'}
                            </span>
                          </div>
                          <div>
                            <label className="mb-1 block text-xs text-gray-500">New Price</label>
                            <input
                              type="number"
                              step="0.00001"
                              value={result.price}
                              onChange={(e) =>
                                onUpdatePrice(result.ticker, parseFloat(e.target.value) || 0)
                              }
                              className={`w-32 rounded-md border bg-gray-900 px-2 py-1.5 font-mono text-sm text-cyan-400 focus:ring-2 focus:outline-none ${
                                error
                                  ? 'border-rose-500 focus:ring-rose-500'
                                  : 'border-gray-600 focus:ring-emerald-500'
                              }`}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={onClose}
                  className="flex-1 rounded-lg bg-gray-800 py-3 font-medium text-white transition-colors hover:bg-gray-700"
                >
                  Cancel
                </button>
                <button
                  onClick={handleApply}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 py-3 font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                >
                  <Check className="h-5 w-5" />
                  Apply {allPrices.length} Price
                  {allPrices.length !== 1 ? 's' : ''}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default ReviewScannedPricesModal;
