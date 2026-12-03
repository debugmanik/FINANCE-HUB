/**
 * Production Stock Fetching Service (Zero-Key Version)
 * Uses yahoo-finance2 for direct market data fetching.
 * Lazy-loaded and instantiated to keep serverless cold starts fast and support v3 API.
 */

let yahooFinanceClient = null;

const getYahooClient = () => {
  if (!yahooFinanceClient) {
    const YahooFinance = require('yahoo-finance2').default;
    yahooFinanceClient = new YahooFinance();
  }
  return yahooFinanceClient;
};

const getStockQuote = async (symbol) => {
  try {
    const yahooFinance = getYahooClient();
    const data = await yahooFinance.quote(symbol);
    return {
      price: data.regularMarketPrice || 0,
      changePercent: data.regularMarketChangePercent || 0,
      name: data.longName || symbol,
      source: 'Market (NSE)',
      status: "success"
    };
  } catch (err) {
    console.error(`[StockService] Fetch Error for ${symbol}:`, err.message);
    return {
      price: 0,
      changePercent: 0,
      name: symbol,
      source: 'Offline',
      error: 'Live data unavailable',
      status: "unavailable"
    };
  }
};

module.exports = { getStockQuote };
