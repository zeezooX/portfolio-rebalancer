import { useCallback, useEffect, useState } from 'react';

import { AlertCircle, Check, Loader, Scan, Upload, X } from 'lucide-react';

import { scanStockPrices } from '../utils/stockScanner';

/**
 * StockScannerModal component
 *
 * A modal dialog that allows users to upload a screenshot of their
 * trading/markets app and automatically extract stock prices using OCR.
 */
export function StockScannerModal({ isOpen, onClose, onResults }) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);
  const [loadingTesseract, setLoadingTesseract] = useState(false);

  // Preload Tesseract.js when modal opens (lazy load)
  useEffect(() => {
    if (!isOpen || loadingTesseract || scanning) return;

    const loadTesseract = async () => {
      setLoadingTesseract(true);
      await scanStockPrices.preload?.();
      setLoadingTesseract(false);
    };

    loadTesseract();
  }, [isOpen, loadingTesseract, scanning]);

  const handleFile = useCallback((file) => {
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }

    setError(null);
    setResults([]);
    setSelectedFile(file);

    // Create preview
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  }, []);

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);

      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFile(e.dataTransfer.files[0]);
      }
    },
    [handleFile]
  );

  const handleScan = useCallback(async () => {
    if (!selectedFile) return;

    setScanning(true);
    setError(null);

    try {
      const scanResults = await scanStockPrices(selectedFile, {
        onProgress: (p) => setProgress(p),
      });

      setResults(scanResults);
      onResults?.(scanResults);
    } catch (err) {
      setError(err.message || 'Failed to scan image');
    } finally {
      setScanning(false);
    }
  }, [selectedFile, onResults]);

  const handleClose = useCallback(() => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setResults([]);
    setError(null);
    setProgress(0);
    onClose?.();
  }, [previewUrl, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="mx-4 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-gray-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-700 p-6">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-white">
            <Scan className="h-6 w-6 text-cyan-400" />
            Stock Price Scanner
          </h2>
          <button
            onClick={handleClose}
            className="rounded-lg p-2 transition-colors hover:bg-gray-800"
          >
            <X className="h-5 w-5 text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-4 p-6">
          {/* Upload Area */}
          {!selectedFile && (
            <>
              {loadingTesseract ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader className="mb-4 h-12 w-12 animate-spin text-cyan-400" />
                  <p className="font-medium text-gray-300">Loading scanner...</p>
                  <p className="mt-2 text-sm text-gray-500">This only happens once</p>
                </div>
              ) : (
                <div
                  className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                    dragActive
                      ? 'border-cyan-400 bg-cyan-400/10'
                      : 'border-gray-600 hover:border-cyan-400'
                  } `}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => document.getElementById('file-input')?.click()}
                >
                  <Upload className="mx-auto mb-4 h-12 w-12 text-gray-500" />
                  <p className="font-medium text-gray-300">
                    Drop a screenshot here, or click to select
                  </p>
                  <p className="mt-2 text-sm text-gray-500">Supports JPG, PNG, GIF</p>
                  <input
                    id="file-input"
                    type="file"
                    accept="image/*"
                    onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                    className="hidden"
                  />
                </div>
              )}
            </>
          )}

          {/* Preview */}
          {selectedFile && (
            <div className="space-y-4">
              <div className="relative">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="h-auto max-h-64 w-full rounded-lg bg-gray-800 object-contain"
                />
                <button
                  onClick={() => {
                    setSelectedFile(null);
                    setPreviewUrl(null);
                    setResults([]);
                    setError(null);
                  }}
                  className="absolute top-2 right-2 rounded-full bg-gray-900/90 p-2 transition-colors hover:bg-red-500"
                >
                  <X className="h-4 w-4 text-white" />
                </button>
              </div>

              {!scanning && results.length === 0 && !error && (
                <button
                  onClick={handleScan}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 py-3 font-semibold text-black transition-colors hover:bg-cyan-400"
                >
                  <Scan className="h-5 w-5" />
                  Scan for Stock Prices
                </button>
              )}
            </div>
          )}

          {/* Progress */}
          {scanning && (
            <div className="space-y-2">
              <div className="h-2 overflow-hidden rounded-full bg-gray-700">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
              <p className="text-center text-sm text-gray-400">
                {progress < 0.3 && 'Preprocessing image...'}
                {progress >= 0.3 && progress < 0.8 && 'Running OCR (this may take a moment)...'}
                {progress >= 0.8 && 'Processing results...'}
              </p>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-4">
              <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-400" />
              <p className="text-red-400">{error}</p>
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Check className="h-5 w-5 text-emerald-400" />
                Found {results.length} stock{results.length !== 1 ? 's' : ''}
              </h3>
              <p className="text-sm text-gray-400">
                Click "Continue" to review and apply these prices.
              </p>
              <button
                onClick={() => onResults?.(results)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-3 font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                Continue
                <Check className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default StockScannerModal;
