/**
 * stockScanner.js - Browser-compatible version
 *
 * Scans a screenshot of a trading/markets app and extracts every visible
 * ticker symbol together with its price using Tesseract.js for OCR.
 *
 * Usage:
 *   const results = await scanStockPrices(imageFile);
 *   // [{ ticker: 'AZG', price: 23.83552, currency: 'EGP' }, ...]
 */
import { EGP_POOL } from '../constants/assets';

// Tesseract.js is loaded lazily to avoid blocking initial page load
let TesseractLib = null;
let preloadPromise = null;

export async function preloadTesseract() {
  if (!preloadPromise) {
    preloadPromise = getTesseract();
  }
  return preloadPromise;
}

async function getTesseract() {
  if (!TesseractLib) {
    TesseractLib = await import('tesseract.js');
  }
  return TesseractLib;
}

/**
 * Preprocess image using Canvas API for better OCR results.
 * Creates a scaled, grayscale version of the image.
 */
async function preprocessImage(imageFile) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(imageFile);

    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      // Scale up for better OCR (tesseract works better with larger images)
      const scaleFactor = img.width < 1500 ? 2 : 1;
      canvas.width = img.width * scaleFactor;
      canvas.height = img.height * scaleFactor;

      // Draw scaled image
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Get image data and convert to grayscale
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      for (let i = 0; i < data.length; i += 4) {
        // Grayscale conversion using luminance formula
        const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        // Increase contrast slightly
        const contrast = 1.2;
        const adjusted = ((gray / 255 - 0.5) * contrast + 0.5) * 255;
        data[i] = adjusted;
        data[i + 1] = adjusted;
        data[i + 2] = adjusted;
      }

      ctx.putImageData(imageData, 0, 0);

      canvas.toBlob((blob) => {
        URL.revokeObjectURL(url);
        resolve(blob);
      }, 'image/png');
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };

    img.src = url;
  });
}

/**
 * Known Egyptian fund tickers for validation.
 */
const KNOWN_TICKERS = new Set(EGP_POOL.filter((ticker) => ticker !== 'SAFE')); // Exclude SAFE from known tickers

/**
 * Parse OCR result text and extract ticker/price pairs using regex.
 * This approach is more reliable than spatial analysis for tesseract.js v5.
 */
function parseTickerPriceFromText(text) {
  const results = [];
  const lines = text.split('\n').filter((line) => line.trim());

  // Pattern: TICKER followed by optional currency and price
  // Requires: price has decimal point and is NOT followed by %
  const tickerPricePattern = /\b([A-Z]{2,6})\s+(?:EGP|USD|EUR|£|\$|€)?\s*([\d,]+\.\d+)(?!%)/gi;

  // Pattern: PRICE followed by TICKER (not followed by %)
  const priceTickerPattern = /(?:^|\s)([\d,]+\.\d+)(?!%)\s+([A-Z]{2,6})(?:\s|$)/i;

  // Lines that indicate non-price content
  const skipPatterns = [
    /fund/i,
    /market/i,
    /view/i,
    /news/i,
    /wallet/i,
    /explore/i,
    /feed/i,
    /home/i,
    /favorites/i,
    /rumble/i,
  ];

  for (const line of lines) {
    // Skip lines that look like navigation or non-price content
    if (skipPatterns.some((pattern) => pattern.test(line))) {
      continue;
    }

    // Skip lines that are percentage changes (contain % symbol)
    if (line.includes('%')) {
      continue;
    }

    // Try pattern 1: TICKER PRICE (e.g., "AZG EGP23.83552" or "BWA 1.95506")
    let match = line.match(tickerPricePattern);
    if (match) {
      const regex = /\b([A-Z]{2,6})\s+(?:EGP|USD|EUR|£|\$|€)?\s*([\d,]+\.\d+)/gi;
      let m;
      while ((m = regex.exec(line)) !== null) {
        const ticker = m[1].toUpperCase();
        const priceStr = m[2].replace(/,/g, '');
        const price = parseFloat(priceStr);

        // Validate: ticker should be in known list or price should look like a stock price
        if (!isNaN(price) && price > 0 && price < 100000) {
          // Check if it's a known ticker or looks like a valid ticker
          if (KNOWN_TICKERS.has(ticker) || (ticker.length >= 2 && ticker.length <= 5)) {
            results.push({
              ticker,
              price,
              currency: 'EGP',
              raw: `${ticker} ${price}`,
            });
          }
        }
      }
      continue;
    }

    // Try pattern 2: PRICE TICKER (e.g., "1.95506 BWA")
    match = line.match(priceTickerPattern);
    if (match) {
      const priceStr = match[1].replace(/,/g, '');
      const ticker = match[2].toUpperCase();
      const price = parseFloat(priceStr);

      if (!isNaN(price) && price > 0 && price < 100000) {
        if (KNOWN_TICKERS.has(ticker) || (ticker.length >= 2 && ticker.length <= 5)) {
          results.push({
            ticker,
            price,
            currency: 'EGP',
            raw: `${ticker} ${price}`,
          });
        }
      }
    }
  }

  return results;
}

/**
 * Scan a screenshot and extract ticker/price pairs.
 *
 * @param {File|Blob} imageFile - The image file to scan.
 * @param {object} [options]
 * @param {boolean} [options.preprocess] - Run image preprocessing (default true).
 * @param {function} [options.onProgress] - Progress callback (0-1).
 * @returns {Promise<Array<{ticker: string, price: number, currency: string, raw: string}>>}
 */
// Attach preload as a static method
scanStockPrices.preload = preloadTesseract;

export async function scanStockPrices(imageFile, options = {}) {
  const opts = {
    preprocess: options.preprocess !== false,
    onProgress: options.onProgress || (() => {}),
  };

  opts.onProgress(0.05);

  // Load Tesseract.js lazily (only when scan is actually used)
  const Tesseract = await getTesseract();

  opts.onProgress(0.15);

  // Preprocess image if enabled
  const ocrInputFile = opts.preprocess ? await preprocessImage(imageFile) : imageFile;

  opts.onProgress(0.3);

  // Run OCR - no logger to avoid function cloning error
  const worker = await Tesseract.createWorker('eng');

  const result = await worker.recognize(ocrInputFile);
  await worker.terminate();

  opts.onProgress(0.9);

  // Parse ticker/price pairs from OCR text
  const results = parseTickerPriceFromText(result.data.text);

  opts.onProgress(1.0);

  return results;
}

/**
 * Internal exports for testing/debugging.
 */
export const _internal = {
  parseTickerPriceFromText,
  preprocessImage,
  KNOWN_TICKERS,
};
