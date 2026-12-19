/**
 * Price Drop Alerts - Track price drops, restocks, and deals on wishlist/owned items
 */

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Bell, Tag, RotateCcw, Trash2, Edit2, Eye,
  AlertTriangle, CheckCircle, Clock, DollarSign,
  ChevronDown, ChevronUp, Filter, X
} from 'lucide-react';
import { FragranceEntry, PricingInfo } from '../types';
import {
  addPriceAlert,
  removePriceAlert,
  updatePriceAlert,
  getPriceAlerts,
  checkPriceAlerts,
  PriceAlert,
  AlertType,
  PriceHistoryEntry
} from '../src/services/priceAlerts';
import { formatInr } from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { BottleImage } from './BottleImage';

interface PriceAlertsProps {
  fragrances: FragranceEntry[];
  onSelectFragrance: (f: FragranceEntry) => void;
  onFetchCurrentPrice?: (fragranceId: string) => Promise<PricingInfo | null>;
}

const ALERT_TYPE_CONFIG = {
  price_drop: { icon: <DollarSign className="w-3 h-3" />, label: 'Price Drop', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  restock: { icon: <RotateCcw className="w-3 h-3" />, label: 'Back in Stock', color: 'text-blue-400', bg: 'bg-blue-500/10' },
  price_below: { icon: <Tag className="w-3 h-3" />, label: 'Below Target', color: 'text-gold-400', bg: 'bg-gold-500/10' },
  deal: { icon: <AlertTriangle className="w-3 h-3" />, label: 'Deal Alert', color: 'text-orange-400', bg: 'bg-orange-500/10' },
};

const STATUS_CONFIG = {
  active: { icon: <Bell className="w-3 h-3" />, label: 'Active', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  triggered: { icon: <CheckCircle className="w-3 h-3" />, label: 'Triggered', color: 'text-gold-400', bg: 'bg-gold-500/10' },
  expired: { icon: <Clock className="w-3 h-3" />, label: 'Expired', color: 'text-ash-400', bg: 'bg-ash-500/10' },
  dismissed: { icon: <X className="w-3 h-3" />, label: 'Dismissed', color: 'text-red-400', bg: 'bg-red-500/10' },
};

export const PriceAlerts: React.FC<PriceAlertsProps> = ({
  fragrances,
  onSelectFragrance,
  onFetchCurrentPrice
}) => {
  const [alerts, setAlerts] = useState<PriceAlert[]>(() => getPriceAlerts());
  const [priceHistory, setPriceHistory] = useState<Record<string, PriceHistoryEntry[]>>({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingAlert, setEditingAlert] = useState<PriceAlert | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'triggered'>('all');
  const [filterType, setFilterType] = useState<'all' | AlertType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  // Refresh alerts when fragrances change
  useEffect(() => {
    setAlerts(getPriceAlerts());
  }, [fragrances]);

  const filteredAlerts = useMemo(() => {
    return alerts.filter(alert => {
      const fragrance = fragrances.find(f => f.id === alert.fragranceId);
      if (!fragrance) return false;

      const matchesSearch = searchQuery === '' ||
        fragrance.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        fragrance.brand.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = filterStatus === 'all' || alert.status === filterStatus;
      const matchesType = filterType === 'all' || alert.alertType === filterType;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [alerts, fragrances, searchQuery, filterStatus, filterType]);

  const activeAlerts = useMemo(() => alerts.filter(a => a.status === 'active'), [alerts]);
  const triggeredAlerts = useMemo(() => alerts.filter(a => a.status === 'triggered'), [alerts]);

  const handleAddAlert = (fragrance: FragranceEntry, data: Partial<PriceAlert>) => {
    triggerHaptic('success');
    const newAlert = addPriceAlert({
      fragranceId: fragrance.id,
      fragranceName: fragrance.name,
      fragranceBrand: fragrance.brand,
      fragranceImageUrl: fragrance.imageUrl,
      alertType: data.alertType || 'price_drop',
      targetPriceInr: data.targetPriceInr,
      enabled: true,
    });
    setAlerts(prev => [...prev, newAlert]);
    setShowAddModal(false);
    setEditingAlert(null);
  };

  const handleUpdateAlert = (alertId: string, data: Partial<PriceAlert>) => {
    triggerHaptic('tap');
    updatePriceAlert(alertId, data);
    setAlerts(getPriceAlerts());
    setEditingAlert(null);
  };

  const handleRemoveAlert = (alertId: string) => {
    triggerHaptic('tap');
    removePriceAlert(alertId);
    setAlerts(getPriceAlerts());
  };

  const handleCheckPrices = async () => {
    if (isChecking || !onFetchCurrentPrice) return;

    setIsChecking(true);
    triggerHaptic('tap');

    const results = await checkPriceAlerts(alerts, onFetchCurrentPrice);
    setAlerts(getPriceAlerts());
    setLastChecked(new Date());

    // Show toast/summary of triggered alerts
    const triggered = results.filter(r => r.triggered);
    if (triggered.length > 0) {
      console.log(`${triggered.length} alerts triggered!`);
    }

    setIsChecking(false);
  };

  const handleOpenAddModal = (fragrance?: FragranceEntry) => {
    triggerHaptic('select');
    if (fragrance) {
      setEditingAlert(null);
      // Pre-fill with fragrance
      setShowAddModal(true);
    } else {
      setShowAddModal(true);
    }
  };

  const getFragranceByAlert = (alert: PriceAlert) => fragrances.find(f => f.id === alert.fragranceId);

  return (
    <div className="animate-atelier-reveal space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-gold-500">Price Alerts</p>
          <h2 className="font-serif text-2xl font-semibold text-[#F1EEE8]">
            Never Miss a Deal
          </h2>
          <p className="text-sm text-ash-400 mt-1">
            Track price drops, restocks & deals on your wishlist
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleCheckPrices}
            disabled={isChecking || !onFetchCurrentPrice || activeAlerts.length === 0}
            className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-[#10141C] border border-white/[0.09] text-xs font-medium text-[#F1EEE8] rounded-lg hover:bg-[#1B202B] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RotateCcw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
            {isChecking ? 'Checking...' : 'Check Now'}
          </button>

          <button
            onClick={() => handleOpenAddModal()}
            className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-gold-500 text-[#0B0D12] font-semibold rounded-lg hover:bg-[#D5AA5C]"
          >
            <Bell className="w-4 h-4" />
            Add Alert
          </button>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-4">
          <p className="text-[10px] uppercase tracking-wider text-ash-400 mb-1">Total Alerts</p>
          <p className="font-mono text-2xl font-bold text-[#F1EEE8] tabular-nums">{alerts.length}</p>
        </div>
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-4">
          <p className="text-[10px] uppercase tracking-wider text-ash-400 mb-1">Active</p>
          <p className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">{activeAlerts.length}</p>
        </div>
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-4">
          <p className="text-[10px] uppercase tracking-wider text-ash-400 mb-1">Triggered</p>
          <p className="font-mono text-2xl font-bold text-gold-400 tabular-nums">{triggeredAlerts.length}</p>
        </div>
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-4">
          <p className="text-[10px] uppercase tracking-wider text-ash-400 mb-1">Last Checked</p>
          <p className="font-mono text-sm font-bold text-ash-400">
            {lastChecked ? lastChecked.toLocaleTimeString() : 'Never'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ash-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search fragrance or brand..."
              className="w-full pl-10 pr-4 py-2 bg-[#10141C] border border-white/[0.09] rounded-lg text-sm text-[#F1EEE8] placeholder-ash-500 focus-luxury"
            />
          </div>

          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value as any)}
            className="px-4 py-2 bg-[#10141C] border border-white/[0.09] rounded-lg text-sm text-[#F1EEE8] focus-luxury"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="triggered">Triggered</option>
            <option value="expired">Expired</option>
            <option value="dismissed">Dismissed</option>
          </select>

          <select
            value={filterType}
            onChange={e => setFilterType(e.target.value as any)}
            className="px-4 py-2 bg-[#10141C] border border-white/[0.09] rounded-lg text-sm text-[#F1EEE8] focus-luxury"
          >
            <option value="all">All Types</option>
            <option value="price_drop">Price Drop</option>
            <option value="restock">Restock</option>
            <option value="price_below">Below Target</option>
            <option value="deal">Deal Alert</option>
          </select>
        </div>
      </div>

      {/* Alerts List */}
      {filteredAlerts.length === 0 ? (
        <div className="bg-[#151922] border border-white/[0.09] rounded-xl p-8 text-center">
          <Bell className="w-12 h-12 mx-auto text-ash-400 mb-4" />
          <h3 className="font-serif text-xl text-[#F1EEE8] mb-2">No alerts yet</h3>
          <p className="text-ash-400 mb-4">
            {alerts.length === 0
              ? 'Add your first price alert to get notified when fragrances go on sale'
              : 'No alerts match your current filters'}
          </p>
          <button
            onClick={() => handleOpenAddModal()}
            className="tactile-press inline-flex items-center gap-2 px-5 py-2.5 bg-gold-500 text-[#0B0D12] font-semibold rounded-lg hover:bg-[#D5AA5C]"
          >
            <Bell className="w-4 h-4" />
            Create Alert
          </button>
        </div>
      ) : (
        <div className="space-y-3" role="list" aria-label="Price alerts">
          {filteredAlerts.map(alert => {
            const fragrance = getFragranceByAlert(alert);
            const typeConfig = ALERT_TYPE_CONFIG[alert.alertType];
            const statusConfig = STATUS_CONFIG[alert.status];

            if (!fragrance) return null;

            const history = priceHistory[alert.fragranceId] || [];
            const currentPrice = fragrance.pricing.sellingPriceInr;
            const targetPrice = alert.targetPriceInr;
            const savings = targetPrice && currentPrice < targetPrice ? targetPrice - currentPrice : 0;

            return (
              <article
                key={alert.id}
                className={`bg-[#151922] border border-white/[0.09] rounded-xl p-4 space-y-3 transition-colors ${
                  alert.status === 'triggered' ? 'border-gold-500/30 bg-gold-500/5' : ''
                }`}
                role="listitem"
              >
                <div className="flex items-start gap-4">
                  <div className="w-14 h-16 rounded-lg overflow-hidden shrink-0 border border-white/[0.09] bg-[#10141C] relative">
                    {fragrance.imageUrl ? (
                      <BottleImage src={fragrance.imageUrl} alt={fragrance.name} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-ash-400 font-serif">
                        {fragrance.brand.slice(0, 3)}
                      </div>
                    )}
                    <div className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-medium ${typeConfig.bg} ${typeConfig.color} border border-current/20`}>
                      {typeConfig.label}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-gold-500 truncate">{fragrance.brand}</p>
                        <h4 className="font-serif text-base font-semibold text-[#F1EEE8] truncate">{fragrance.name}</h4>
                        <p className="text-[11px] text-ash-400">{fragrance.category}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${statusConfig.bg} ${statusConfig.color} ${statusConfig.border} text-xs font-medium`}>
                          {statusConfig.icon}
                          {statusConfig.label}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 mt-2 text-sm">
                      <span className="font-mono font-semibold text-gold-500 tabular-nums">
                        Current: {formatInr(currentPrice)}
                      </span>
                      {targetPrice && (
                        <>
                          <span className="flex items-center gap-1 text-ash-400">
                            <Tag className="w-3 h-3" />
                            Target: {formatInr(targetPrice)}
                          </span>
                          {savings > 0 && (
                            <span className="flex items-center gap-1 text-emerald-400 font-medium">
                              <DollarSign className="w-3 h-3" />
                              Save {formatInr(savings)}!
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-ash-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Created {new Date(alert.createdAt).toLocaleDateString()}
                    </span>
                    {alert.lastCheckedAt && (
                      <span className="flex items-center gap-1">
                        <Eye className="w-3 h-3" />
                        Checked {new Date(alert.lastCheckedAt).toLocaleDateString()}
                      </span>
                    )}
                    {alert.triggeredAt && (
                      <span className="flex items-center gap-1 text-gold-400">
                        <CheckCircle className="w-3 h-3" />
                        Triggered {new Date(alert.triggeredAt).toLocaleDateString()}
                      </span>
                    )}
                    {alert.triggeredPriceInr && (
                      <span className="font-mono text-gold-400">
                        @ {formatInr(alert.triggeredPriceInr)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onSelectFragrance(fragrance)}
                      className="tactile-press px-3 py-1.5 bg-[#10141C] border border-white/[0.09] rounded-lg text-xs text-[#F1EEE8] hover:bg-[#1B202B]"
                    >
                      View
                    </button>
                    {alert.status === 'active' && (
                      <button
                        onClick={() => handleUpdateAlert(alert.id, { status: 'dismissed' })}
                        className="tactile-press px-3 py-1.5 bg-[#10141C] border border-red-500/30 rounded-lg text-xs text-red-400 hover:bg-red-500/10"
                      >
                        Dismiss
                      </button>
                    )}
                    {alert.status === 'triggered' && (
                      <button
                        onClick={() => handleUpdateAlert(alert.id, { status: 'active', triggeredAt: undefined, triggeredPriceInr: undefined })}
                        className="tactile-press px-3 py-1.5 bg-[#10141C] border border-emerald-500/30 rounded-lg text-xs text-emerald-400 hover:bg-emerald-500/10"
                      >
                        Reactivate
                      </button>
                    )}
                    <button
                      onClick={() => setEditingAlert(alert)}
                      className="tactile-press p-1.5 text-ash-400 hover:text-gold-500"
                      aria-label="Edit alert"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleRemoveAlert(alert.id)}
                      className="tactile-press p-1.5 text-ash-400 hover:text-red-400"
                      aria-label="Delete alert"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {(showAddModal || editingAlert) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#151922] border border-white/[0.09] rounded-xl w-full max-w-md p-6 animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-serif text-xl font-semibold text-[#F1EEE8]">
                {editingAlert ? 'Edit Alert' : 'Create Price Alert'}
              </h3>
              <button
                onClick={() => { triggerHaptic('tap'); setShowAddModal(false); setEditingAlert(null); }}
                className="tactile-press p-1 text-ash-400 hover:text-[#F1EEE8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <AlertForm
              fragrances={fragrances}
              initialAlert={editingAlert}
              onSubmit={(data) => {
                if (editingAlert) {
                  handleUpdateAlert(editingAlert.id, data);
                } else {
                  // Find selected fragrance
                  const fragrance = fragrances.find(f => f.id === data.fragranceId);
                  if (fragrance) handleAddAlert(fragrance, data);
                }
              }}
              onCancel={() => { triggerHaptic('tap'); setShowAddModal(false); setEditingAlert(null); }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

// Alert Form Component
interface AlertFormProps {
  fragrances: FragranceEntry[];
  initialAlert?: PriceAlert | null;
  onSubmit: (data: Partial<PriceAlert>) => void;
  onCancel: () => void;
}

const AlertForm: React.FC<AlertFormProps> = ({ fragrances, initialAlert, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState<Partial<PriceAlert>>({
    fragranceId: initialAlert?.fragranceId || '',
    alertType: initialAlert?.alertType || 'price_drop',
    targetPriceInr: initialAlert?.targetPriceInr || undefined,
    enabled: true,
  });

  const [selectedFragrance, setSelectedFragrance] = useState<FragranceEntry | null>(
    initialAlert ? fragrances.find(f => f.id === initialAlert.fragranceId) || null : null
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic('success');
    onSubmit(formData);
  };

  const handleFragranceSelect = (f: FragranceEntry) => {
    setSelectedFragrance(f);
    setFormData(prev => ({ ...prev, fragranceId: f.id }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Fragrance Selector */}
      <div>
        <label className="block text-[10px] uppercase tracking-wider text-ash-400 mb-2">Fragrance</label>
        {selectedFragrance ? (
          <button
            type="button"
            onClick={() => setSelectedFragrance(null)}
            className="tactile-press w-full flex items-center gap-3 p-3 bg-[#10141C] border border-white/[0.09] rounded-lg text-left hover:border-gold-500/30"
          >
            <div className="w-10 h-12 rounded-lg overflow-hidden border border-white/[0.09] bg-[#10141C] relative">
              {selectedFragrance.imageUrl ? (
                <BottleImage src={selectedFragrance.imageUrl} alt={selectedFragrance.name} />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[10px] text-ash-400 font-serif">
                  {selectedFragrance.brand.slice(0, 3)}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-gold-500 truncate">{selectedFragrance.brand}</p>
              <p className="font-serif text-sm font-semibold text-[#F1EEE8] truncate">{selectedFragrance.name}</p>
              <p className="text-[11px] text-ash-400">{formatInr(selectedFragrance.pricing.sellingPriceInr)}</p>
            </div>
            <ChevronDown className="w-4 h-4 text-ash-400" />
          </button>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {fragrances.map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => handleFragranceSelect(f)}
                className="tactile-press w-full flex items-center gap-3 p-3 bg-[#10141C] border border-white/[0.09] rounded-lg text-left hover:border-gold-500/30"
              >
                <div className="w-10 h-12 rounded-lg overflow-hidden border border-white/[0.09] bg-[#10141C] relative">
                  {f.imageUrl ? (
                    <BottleImage src={f.imageUrl} alt={f.name} />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-ash-400 font-serif">
                      {f.brand.slice(0, 3)}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-gold-500 truncate">{f.brand}</p>
                  <p className="font-serif text-sm font-semibold text-[#F1EEE8] truncate">{f.name}</p>
                  <p className="text-[11px] text-ash-400">{formatInr(f.pricing.sellingPriceInr)}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Alert Type */}
      <div>
        <label className="block text-[10px] uppercase tracking-wider text-ash-400 mb-2">Alert Type</label>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(ALERT_TYPE_CONFIG).map(([key, config]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFormData(prev => ({ ...prev, alertType: key as AlertType }))}
              className={`tactile-press flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-colors ${
                formData.alertType === key
                  ? 'border-gold-500 bg-gold-500/10'
                  : 'border-white/[0.09] bg-[#10141C] hover:border-white/[0.16]'
              }`}
            >
              {config.icon}
              <span className="text-xs font-medium text-[#F1EEE8]">{config.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Target Price */}
      {(formData.alertType === 'price_drop' || formData.alertType === 'price_below') && (
        <div>
          <label className="block text-[10px] uppercase tracking-wider text-ash-400 mb-2">Target Price (₹)</label>
          <input
            type="number"
            value={formData.targetPriceInr || ''}
            onChange={e => setFormData(prev => ({ ...prev, targetPriceInr: e.target.value ? parseInt(e.target.value) : undefined }))}
            placeholder="e.g., 3500"
            className="w-full px-4 py-3 bg-[#10141C] border border-white/[0.09] rounded-lg text-sm text-[#F1EEE8] focus-luxury"
            min="1"
          />
          <p className="text-[10px] text-ash-500 mt-1">Alert when price drops below this amount</p>
        </div>
      )}

      {/* Buttons */}
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 tactile-press py-3 bg-[#10141C] border border-white/[0.09] rounded-lg font-semibold text-[#F1EEE8] hover:bg-[#1B202B]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!formData.fragranceId || (formData.alertType !== 'restock' && !formData.targetPriceInr)}
          className="flex-1 tactile-press py-3 bg-gold-500 text-[#0B0D12] font-semibold rounded-lg hover:bg-[#D5AA5C] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {initialAlert ? 'Save Changes' : 'Create Alert'}
        </button>
      </div>
    </form>
  );
};