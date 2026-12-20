/**
 * Price Drop Alerts System
 * Tracks price changes and notifies when fragrances drop below target price
 */

export interface PriceAlert {
  id: string;
  fragranceId: string;
  fragranceName: string;
  brand: string;
  targetPriceInr: number;
  currentPriceInr: number | null;
  retailerId: string; // 'any' or specific retailer
  retailerName: string;
  isActive: boolean;
  status: 'active' | 'triggered' | 'dismissed';
  alertType: 'price_drop' | 'restock';
  createdAt: number;
  lastChecked: number;
  lastCheckedAt: number;
  lastNotified: number | null;
  notifyOnDrop: boolean;
  notifyOnRestock: boolean;
  triggeredAt: number | null;
  triggeredPriceInr: number | null;
  priceHistory: PricePoint[];
}

export interface PricePoint {
  timestamp: number;
  priceInr: number | null;
  retailerId: string;
  retailerName: string;
  stockStatus: 'in_stock' | 'sold_out' | 'unavailable' | 'limited';
  source: 'manual' | 'auto_scrape' | 'api';
}

export interface PriceCheckResult {
  fragranceId: string;
  fragranceName: string;
  brand: string;
  alerts: PriceAlert[];
  newPrices: Array<{
    retailerId: string;
    retailerName: string;
    priceInr: number | null;
    stockStatus: string;
    changed: boolean;
    dropAmount?: number;
    dropPercent?: number;
  }>;
  triggeredAlerts: PriceAlert[];
}

// In-memory store (in production, use Firebase/localStorage)
const ALERTS_KEY = 'fragpedia_price_alerts';
const PRICE_HISTORY_KEY = 'fragpedia_price_history';

function getStoredAlerts(): PriceAlert[] {
  try {
    const stored = localStorage.getItem(ALERTS_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveAlerts(alerts: PriceAlert[]): void {
  try {
    localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
  } catch (e) {
    console.error('Failed to save price alerts:', e);
  }
}

function getPriceHistory(fragranceId: string): PricePoint[] {
  try {
    const stored = localStorage.getItem(`${PRICE_HISTORY_KEY}_${fragranceId}`);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function savePriceHistory(fragranceId: string, history: PricePoint[]): void {
  try {
    // Keep last 100 points
    localStorage.setItem(`${PRICE_HISTORY_KEY}_${fragranceId}`, JSON.stringify(history.slice(-100)));
  } catch (e) {
    console.error('Failed to save price history:', e);
  }
}

// Create a new price alert
export function createPriceAlert(
  fragranceId: string,
  fragranceName: string,
  brand: string,
  targetPriceInr: number,
  retailerId: string = 'any',
  retailerName: string = 'Any Retailer',
  options: { notifyOnDrop?: boolean; notifyOnRestock?: boolean } = {}
): PriceAlert {
  const alerts = getStoredAlerts();

  // Check for duplicate
  const existing = alerts.find(a =>
    a.fragranceId === fragranceId &&
    a.targetPriceInr === targetPriceInr &&
    a.retailerId === retailerId &&
    a.isActive
  );

  if (existing) {
    // Update existing
    existing.notifyOnDrop = options.notifyOnDrop ?? existing.notifyOnDrop;
    existing.notifyOnRestock = options.notifyOnRestock ?? existing.notifyOnRestock;
    saveAlerts(alerts);
    return existing;
  }

  const newAlert: PriceAlert = {
    id: `alert_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    fragranceId,
    fragranceName,
    brand,
    targetPriceInr,
    currentPriceInr: null,
    retailerId,
    retailerName,
    isActive: true,
    status: 'active',
    alertType: options.notifyOnDrop ? 'price_drop' : 'restock',
    createdAt: Date.now(),
    lastChecked: 0,
    lastCheckedAt: 0,
    lastNotified: null,
    notifyOnDrop: options.notifyOnDrop ?? true,
    notifyOnRestock: options.notifyOnRestock ?? true,
    triggeredAt: null,
    triggeredPriceInr: null,
    priceHistory: [],
  };

  alerts.push(newAlert);
  saveAlerts(alerts);
  return newAlert;
}

// Get all alerts for a fragrance
export function getAlertsForFragrance(fragranceId: string): PriceAlert[] {
  return getStoredAlerts().filter(a => a.fragranceId === fragranceId && a.isActive);
}

// Get all active alerts
export function getAllActiveAlerts(): PriceAlert[] {
  return getStoredAlerts().filter(a => a.isActive);
}

// Update alert
export function updatePriceAlert(alertId: string, updates: Partial<PriceAlert>): PriceAlert | null {
  const alerts = getStoredAlerts();
  const idx = alerts.findIndex(a => a.id === alertId);
  if (idx === -1) return null;

  alerts[idx] = { ...alerts[idx], ...updates };
  saveAlerts(alerts);
  return alerts[idx];
}

// Delete alert
export function deletePriceAlert(alertId: string): boolean {
  const alerts = getStoredAlerts();
  const idx = alerts.findIndex(a => a.id === alertId);
  if (idx === -1) return false;

  alerts.splice(idx, 1);
  saveAlerts(alerts);
  return true;
}

// Toggle alert active state
export function togglePriceAlert(alertId: string): PriceAlert | null {
  const alerts = getStoredAlerts();
  const alert = alerts.find(a => a.id === alertId);
  if (!alert) return null;

  alert.isActive = !alert.isActive;
  saveAlerts(alerts);
  return alert;
}

// Check current prices against alerts
export async function checkPriceAlerts(fragrances: any[]): Promise<PriceCheckResult[]> {
  const alerts = getAllActiveAlerts();
  const results: PriceCheckResult[] = [];

  // Group alerts by fragrance
  const alertsByFragrance = new Map<string, PriceAlert[]>();
  for (const alert of alerts) {
    if (!alertsByFragrance.has(alert.fragranceId)) {
      alertsByFragrance.set(alert.fragranceId, []);
    }
    alertsByFragrance.get(alert.fragranceId)!.push(alert);
  }

  for (const [fragranceId, fragranceAlerts] of alertsByFragrance) {
    const fragrance = fragrances.find(f => f.id === fragranceId);
    if (!fragrance) continue;

    const triggeredAlerts: PriceAlert[] = [];
    const newPrices: PriceCheckResult['newPrices'] = [];

    // Check each retailer quote
    const quotes = fragrance.pricing?.retailerQuotes || [];
    const primaryQuote = fragrance.pricing; // Primary price

    // Build retailer price map
    const retailerPrices = new Map<string, { price: number | null; stock: string; name: string }>();

    // Add primary retailer
    if (primaryQuote.retailerName && primaryQuote.sellingPriceInr !== null) {
      retailerPrices.set(primaryQuote.retailerName, {
        price: primaryQuote.sellingPriceInr,
        stock: primaryQuote.stockStatus,
        name: primaryQuote.retailerName,
      });
    }

    // Add quotes
    for (const quote of quotes) {
      retailerPrices.set(quote.retailerName, {
        price: quote.sellingPriceInr,
        stock: quote.stockStatus,
        name: quote.retailerName,
      });
    }

    // Check each alert
    for (const alert of fragranceAlerts) {
      alert.lastChecked = Date.now();

      // Find matching retailer price
      let matchedPrice: { price: number | null; stock: string; name: string } | null = null;

      if (alert.retailerId === 'any') {
        // Find best price across all retailers
        let bestPrice: number | null = null;
        let bestRetailer: string = '';
        let bestStock: string = '';

        for (const [name, data] of retailerPrices) {
          if (data.price !== null && (bestPrice === null || data.price < bestPrice)) {
            bestPrice = data.price;
            bestRetailer = name;
            bestStock = data.stock;
          }
        }

        if (bestPrice !== null) {
          matchedPrice = { price: bestPrice, stock: bestStock, name: bestRetailer };
        }
      } else {
        matchedPrice = retailerPrices.get(alert.retailerName) || null;
      }

      if (matchedPrice) {
        const oldPrice = alert.currentPriceInr;
        alert.currentPriceInr = matchedPrice.price;

        // Record price history
        const history = getPriceHistory(alert.fragranceId);
        history.push({
          timestamp: Date.now(),
          priceInr: matchedPrice.price,
          retailerId: alert.retailerId,
          retailerName: matchedPrice.name,
          stockStatus: matchedPrice.stock as any,
          source: 'auto_scrape',
        });
        savePriceHistory(alert.fragranceId, history);
        alert.priceHistory = history.slice(-20); // Keep last 20 in alert

        // Check for price drop
        if (oldPrice !== null && matchedPrice.price !== null && matchedPrice.price < oldPrice) {
          const dropAmount = oldPrice - matchedPrice.price;
          const dropPercent = (dropAmount / oldPrice) * 100;

          newPrices.push({
            retailerId: alert.retailerId,
            retailerName: matchedPrice.name,
            priceInr: matchedPrice.price,
            stockStatus: matchedPrice.stock,
            changed: true,
            dropAmount,
            dropPercent,
          });

          // Check if dropped below target
          if (alert.notifyOnDrop && matchedPrice.price <= alert.targetPriceInr && matchedPrice.price < (oldPrice || Infinity)) {
            // Check cooldown (don't notify more than once per day)
            const lastNotified = alert.lastNotified || 0;
            if (Date.now() - lastNotified > 24 * 60 * 60 * 1000) {
              triggeredAlerts.push(alert);
              alert.lastNotified = Date.now();
            }
          }

          // Check for restock
          if (alert.notifyOnRestock && matchedPrice.stock === 'in_stock' && oldPrice !== null) {
            const lastNotified = alert.lastNotified || 0;
            if (Date.now() - lastNotified > 24 * 60 * 60 * 1000) {
              triggeredAlerts.push(alert);
              alert.lastNotified = Date.now();
            }
          }
        } else if (oldPrice === null) {
          // First check
          newPrices.push({
            retailerId: alert.retailerId,
            retailerName: matchedPrice.name,
            priceInr: matchedPrice.price,
            stockStatus: matchedPrice.stock,
            changed: false,
          });
        }
      }
    }

    // Save updated alerts
    const allAlerts = getStoredAlerts();
    for (const updatedAlert of fragranceAlerts) {
      const idx = allAlerts.findIndex(a => a.id === updatedAlert.id);
      if (idx !== -1) allAlerts[idx] = updatedAlert;
    }
    saveAlerts(allAlerts);

    results.push({
      fragranceId,
      fragranceName: fragrance.name,
      brand: fragrance.brand,
      alerts: fragranceAlerts,
      newPrices,
      triggeredAlerts,
    });
  }

  return results;
}

// Get price history for charting
export function getPriceHistoryForChart(fragranceId: string, retailerId?: string): PricePoint[] {
  const history = getPriceHistory(fragranceId);
  if (retailerId && retailerId !== 'any') {
    return history.filter(h => h.retailerId === retailerId);
  }
  return history;
}

// Format price for display
export function formatPriceDropAlert(alert: PriceAlert, currentPrice: number): string {
  const drop = alert.currentPriceInr !== null && alert.currentPriceInr < (alert.priceHistory[alert.priceHistory.length - 2]?.priceInr || Infinity)
    ? (alert.priceHistory[alert.priceHistory.length - 2]?.priceInr || 0) - alert.currentPriceInr
    : 0;

  return `💰 **Price Alert**: ${alert.brand} ${alert.fragranceName} dropped to ₹${currentPrice.toLocaleString()} at ${alert.retailerName}${drop > 0 ? ` (₹${drop.toLocaleString()} off)` : ''}! Target: ₹${alert.targetPriceInr.toLocaleString()}`;
}

// Get alert summary for dashboard
export function getAlertsSummary(): {
  totalActive: number;
  triggeredToday: number;
  totalSavings: number; // Potential savings if all targets met
  byFragrance: number;
} {
  const alerts = getAllActiveAlerts();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStart = today.getTime();

  let triggeredToday = 0;
  let totalSavings = 0;
  const fragranceIds = new Set<string>();

  for (const alert of alerts) {
    fragranceIds.add(alert.fragranceId);
    if (alert.lastNotified && alert.lastNotified >= todayStart) {
      triggeredToday++;
    }
    if (alert.currentPriceInr !== null && alert.currentPriceInr < alert.targetPriceInr) {
      totalSavings += alert.targetPriceInr - alert.currentPriceInr;
    }
  }

  return {
    totalActive: alerts.length,
    triggeredToday,
    totalSavings,
    byFragrance: fragranceIds.size,
  };
}

// Export alerts for backup
export function exportAlerts(): string {
  return JSON.stringify(getStoredAlerts(), null, 2);
}

// Import alerts from backup
export function importAlerts(json: string): { success: number; failed: number } {
  try {
    const imported = JSON.parse(json);
    if (!Array.isArray(imported)) throw new Error('Invalid format');

    const existing = getStoredAlerts();
    let success = 0, failed = 0;

    for (const alert of imported) {
      if (alert.id && alert.fragranceId && alert.targetPriceInr) {
        // Check for duplicate
        const exists = existing.some(a => a.id === alert.id);
        if (!exists) {
          existing.push(alert);
          success++;
        } else {
          failed++;
        }
      } else {
        failed++;
      }
    }

    saveAlerts(existing);
    return { success, failed };
  } catch {
    return { success: 0, failed: 1 };
  }
}