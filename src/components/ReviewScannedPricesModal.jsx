import { useState } from 'react';
import { X, Check, AlertCircle, Scan } from 'lucide-react';
import { ASSET_META } from '../constants/assets';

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

  const egpTickers = ['BWA', 'AZG', 'MTF'];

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
  const relevantPrices = scannedPrices.filter((p) =>
    egpTickers.includes(p.ticker)
  );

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

    onApply();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-gray-900 rounded-2xl max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Scan className="w-6 h-6 text-emerald-400" />
            Review Scanned Prices
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {allPrices.length === 0 ? (
            <div className="text-center py-8">
              <AlertCircle className="w-12 h-12 mx-auto text-amber-400 mb-3" />
              <p className="text-gray-300 font-medium">
                No EGP stock prices detected
              </p>
              <p className="text-gray-500 text-sm mt-2">
                The scanner couldn't find prices for BWA, AZG, or MTF.
              </p>
              <button
                onClick={onClose}
                className="mt-4 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm transition-colors"
              >
                Close
              </button>
            </div>
          ) : (
            <>
              <p className="text-gray-400 text-sm">
                Review and adjust the scanned prices before applying them to your
                portfolio.
              </p>

              <div className="bg-gray-800 rounded-lg divide-y divide-gray-700">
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
                            {error && (
                              <AlertCircle className="w-4 h-4 text-rose-400" />
                            )}
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {asset?.name || result.ticker}
                          </p>
                          {error && (
                            <p className="text-xs text-rose-400 mt-1">
                              {error}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <div>
                            <label className="block text-xs text-gray-500 mb-1">
                              Current
                            </label>
                            <span className="font-mono text-gray-400 text-sm">
                              E£{result.currentPrice?.toFixed(5) || '0.00000'}
                            </span>
                          </div>
                          <div>
                            <label className="block text-xs text-gray-500 mb-1">
                              New Price
                            </label>
                            <input
                              type="number"
                              step="0.00001"
                              value={result.price}
                              onChange={(e) =>
                                onUpdatePrice(result.ticker, parseFloat(e.target.value) || 0)
                              }
                              className={`w-32 bg-gray-900 border rounded-md px-2 py-1.5 text-sm font-mono text-cyan-400 focus:outline-none focus:ring-2 ${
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
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleApply}
                  className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Check className="w-5 h-5" />
                  Apply {allPrices.length} Price{allPrices.length !== 1 ? 's' : ''}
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
