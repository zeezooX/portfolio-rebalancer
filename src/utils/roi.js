import { ASSET_META, ORDER } from '../constants/assets';
import { n } from './formatters';

/**
 * Calculate the current value of a holdings snapshot at current prices
 */
export function calculateCurrentValue(holdings, prices, egpPerUsd) {
  let valueUSD = 0;

  ORDER.forEach((sym) => {
    const meta = ASSET_META[sym];
    const holding = holdings[sym];

    if (!holding) return;

    const nativeValue = meta.isCash ? n(holding.value) : n(holding.qty) * n(prices[sym]);

    const valueInUSD = meta.currency === 'USD' ? nativeValue : nativeValue / (egpPerUsd || 1);

    valueUSD += valueInUSD;
  });

  return valueUSD;
}

/**
 * Calculate total invested amount (sum of all contributions) up to and including a specific month
 */
export function calculateInvested(history, upToIndex, currentEgpPerUsd) {
  let totalEGP = 0;

  for (let i = 0; i <= upToIndex && i < history.length; i++) {
    totalEGP += n(history[i].monthlyEGP);
  }

  return {
    totalEGP,
    totalUSD: totalEGP / (currentEgpPerUsd || 1),
  };
}

/**
 * Calculate ROI metrics for a specific month's contribution (or month 0 = initial investment)
 * Compares the portion of current portfolio attributable to that month's investment
 */
export function calculateROIForMonth(
  history,
  monthIndex,
  currentPrices,
  currentEgpPerUsd,
  initialHoldingsSnapshot,
  initialInvestmentEGP
) {
  // Month 0 = initial investment
  if (monthIndex === -1 || monthIndex === 'initial') {
    if (!initialHoldingsSnapshot || !initialInvestmentEGP) return null;

    const investedThisMonth = initialInvestmentEGP;

    // Calculate current value of the entire portfolio
    const latestHoldings =
      history.length > 0 ? history[0]?.holdingsSnapshot : initialHoldingsSnapshot;
    if (!latestHoldings) return null;

    // For initial investment, use ratio of initial to total invested
    const totalInvestedEGP =
      initialInvestmentEGP + history.reduce((sum, m) => sum + n(m.monthlyEGP), 0);

    // Estimate current value attributable to initial investment
    const estimatedCurrentValueEGP = Object.keys(initialHoldingsSnapshot).reduce((sum, sym) => {
      const meta = ASSET_META[sym];
      const qty = initialHoldingsSnapshot[sym].qty;
      const value = initialHoldingsSnapshot[sym].value;
      if (!qty && !value) return sum;

      const nativeValue = meta.isCash ? n(value) : qty * n(currentPrices[sym]);
      const valueInEGP = meta.currency === 'USD' ? nativeValue * currentEgpPerUsd : nativeValue;
      return sum + valueInEGP;
    }, 0);

    // Calculate current value in USD
    const currentValueUSD = estimatedCurrentValueEGP / currentEgpPerUsd;

    // Calculate what the portfolio was worth at the time of contribution (in USD at that time)
    const valueAtContributionUSD = investedThisMonth / currentEgpPerUsd;

    // Calculate gain/loss and ROI percentage
    const gainLossEGP = estimatedCurrentValueEGP - investedThisMonth;
    const roiPercent = totalInvestedEGP > 0 ? (gainLossEGP / investedThisMonth) * 100 : 0;

    return {
      investedEGP: investedThisMonth,
      currentValueEGP: estimatedCurrentValueEGP,
      gainLossEGP,
      roiPercent,
      valueAtContributionUSD,
      currentValueUSD,
      isInitial: true,
    };
  }

  const month = history[monthIndex];
  if (!month) return null;

  // Calculate how much was invested this month
  const investedThisMonth = month.monthlyEGP;

  // Calculate current value of the entire portfolio
  const latestHoldings = history[0]?.holdingsSnapshot;
  if (!latestHoldings) return null;

  // Get the holdings snapshot right after this month's contribution
  const holdingsAfterContribution = month.holdingsSnapshot;
  if (!holdingsAfterContribution) return null;

  // Calculate total invested amount up to and including this month
  const totalInvestedEGP =
    initialInvestmentEGP +
    history.slice(0, monthIndex + 1).reduce((sum, m) => sum + n(m.monthlyEGP), 0);

  // Estimate current value attributable to this month's contribution
  const estimatedCurrentValueEGP = Object.keys(month.allocation).reduce((sum, sym) => {
    const meta = ASSET_META[sym];
    const holding = month.allocation[sym];
    const oldPrice = month.prices[sym];
    const qty = n(holding) / n(oldPrice);
    if (!qty) return sum;

    const nativeValue = meta.isCash ? n(holding) : qty * n(currentPrices[sym]);
    const valueInEGP = meta.currency === 'USD' ? nativeValue * currentEgpPerUsd : nativeValue;
    return sum + valueInEGP;
  }, 0);

  // Calculate current value in USD
  const currentValueUSD = estimatedCurrentValueEGP / currentEgpPerUsd;

  // Calculate what the portfolio was worth at the time of contribution (in USD at that time)
  const oldEgpPerUsd = month.egpPerUsd || currentEgpPerUsd;
  const valueAtContributionUSD = investedThisMonth / oldEgpPerUsd;

  // Calculate gain/loss and ROI percentage
  const gainLossEGP = estimatedCurrentValueEGP - investedThisMonth;
  const roiPercent = totalInvestedEGP > 0 ? (gainLossEGP / investedThisMonth) * 100 : 0;

  return {
    investedEGP: investedThisMonth,
    currentValueEGP: estimatedCurrentValueEGP,
    gainLossEGP,
    roiPercent,
    valueAtContributionUSD,
    currentValueUSD,
    isInitial: false,
  };
}

/**
 * Calculate overall portfolio ROI
 */
export function calculateOverallROI(holdings, prices, egpPerUsd, totalInvestedEGP) {
  const currentValueUSD = calculateCurrentValue(holdings, prices, egpPerUsd);
  const currentValueEGP = currentValueUSD * egpPerUsd;
  const investedUSD = totalInvestedEGP / egpPerUsd;

  const gainLossEGP = currentValueEGP - totalInvestedEGP;
  const gainLossUSD = currentValueUSD - investedUSD;
  const roiPercent = totalInvestedEGP > 0 ? (gainLossEGP / totalInvestedEGP) * 100 : 0;

  return {
    currentValueEGP,
    currentValueUSD,
    investedEGP: totalInvestedEGP,
    investedUSD,
    gainLossEGP,
    gainLossUSD,
    roiPercent,
  };
}
