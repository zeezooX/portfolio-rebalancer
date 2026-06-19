import { useState, useCallback, useEffect } from "react";
import { Upload, Scan, X, Check, AlertCircle, Loader } from "lucide-react";
import { scanStockPrices } from "../utils/stockScanner";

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
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file");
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
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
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
    [handleFile],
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
      setError(err.message || "Failed to scan image");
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
      <div className="bg-gray-900 rounded-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Scan className="w-6 h-6 text-cyan-400" />
            Stock Price Scanner
          </h2>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Upload Area */}
          {!selectedFile && (
            <>
              {loadingTesseract ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader className="w-12 h-12 text-cyan-400 animate-spin mb-4" />
                  <p className="text-gray-300 font-medium">
                    Loading scanner...
                  </p>
                  <p className="text-gray-500 text-sm mt-2">
                    This only happens once
                  </p>
                </div>
              ) : (
                <div
                  className={`
                    border-2 border-dashed rounded-xl p-8 text-center
                    transition-colors cursor-pointer
                    ${
                      dragActive
                        ? "border-cyan-400 bg-cyan-400/10"
                        : "border-gray-600 hover:border-cyan-400"
                    }
                  `}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => document.getElementById("file-input")?.click()}
                >
                  <Upload className="w-12 h-12 mx-auto text-gray-500 mb-4" />
                  <p className="text-gray-300 font-medium">
                    Drop a screenshot here, or click to select
                  </p>
                  <p className="text-gray-500 text-sm mt-2">
                    Supports JPG, PNG, GIF
                  </p>
                  <input
                    id="file-input"
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      e.target.files?.[0] && handleFile(e.target.files[0])
                    }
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
                  className="w-full h-auto rounded-lg max-h-64 object-contain bg-gray-800"
                />
                <button
                  onClick={() => {
                    setSelectedFile(null);
                    setPreviewUrl(null);
                    setResults([]);
                    setError(null);
                  }}
                  className="absolute top-2 right-2 p-2 bg-gray-900/90 hover:bg-red-500 rounded-full transition-colors"
                >
                  <X className="w-4 h-4 text-white" />
                </button>
              </div>

              {!scanning && results.length === 0 && !error && (
                <button
                  onClick={handleScan}
                  className="w-full py-3 bg-cyan-500 hover:bg-cyan-400 text-black font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Scan className="w-5 h-5" />
                  Scan for Stock Prices
                </button>
              )}
            </div>
          )}

          {/* Progress */}
          {scanning && (
            <div className="space-y-2">
              <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
              <p className="text-gray-400 text-sm text-center">
                {progress < 0.3 && "Preprocessing image..."}
                {progress >= 0.3 &&
                  progress < 0.8 &&
                  "Running OCR (this may take a moment)..."}
                {progress >= 0.8 && "Processing results..."}
              </p>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <p className="text-red-400">{error}</p>
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Check className="w-5 h-5 text-emerald-400" />
                Found {results.length} stock{results.length !== 1 ? "s" : ""}
              </h3>
              <p className="text-gray-400 text-sm">
                Click "Continue" to review and apply these prices.
              </p>
              <button
                onClick={() => onResults?.(results)}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                Continue
                <Check className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default StockScannerModal;
