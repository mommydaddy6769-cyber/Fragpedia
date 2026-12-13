/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { ActiveTab, CollectionStatus, FragranceEntry, PersonalReview } from './types';
import { INITIAL_FRAGRANCES } from './src/data/initialFragrances';
import {
  auth,
  deleteFragranceFromCloud,
  loadUserFragrances,
  saveFragranceToCloud,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './src/services/firebase';
import { exportBackupJson, isFragranceReviewed } from './src/utils/fragranceHelpers';
import { triggerHaptic } from './src/utils/haptics';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { DashboardView } from './components/DashboardView';
import { CollectionView } from './components/CollectionView';
import { ComparisonView } from './components/ComparisonView';
import { JournalView } from './components/JournalView';
import { SourcesView } from './components/SourcesView';
import { FragranceDetailView } from './components/FragranceDetailView';
import { FragranceFormModal } from './components/FragranceFormModal';

const STORAGE_KEY = 'scent_journal_fragrances_v1';

const resolvePerfumeNetworkImage = (entry: FragranceEntry, bundledMap: Map<string, string>): string => {
  const defaultPnImg = bundledMap.get(entry.id) || '';
  if (!entry.imageUrl) return defaultPnImg;
  if (entry.imageUrl.includes('bottle_') && defaultPnImg) {
    return defaultPnImg;
  }
  return entry.imageUrl;
};

const hydrateWithBundledDefaults = (entry: FragranceEntry, bundledById: Map<string, FragranceEntry>): FragranceEntry => {
  const bundled = bundledById.get(entry.id);
  const resolvedImageUrl = resolvePerfumeNetworkImage(entry, new Map(Array.from(bundledById.entries()).map(([k, v]) => [k, v.imageUrl])));
  if (!bundled) {
    return { ...entry, imageUrl: resolvedImageUrl };
  }
  const hasMultiQuotes = Array.isArray(entry.pricing?.retailerQuotes) && entry.pricing.retailerQuotes.length >= 4;
  return {
    ...entry,
    imageUrl: resolvedImageUrl,
    pricing: hasMultiQuotes ? entry.pricing : bundled.pricing,
    sources: {
      ...entry.sources,
      secondTheoryUrl: entry.sources?.secondTheoryUrl ?? bundled.sources.secondTheoryUrl,
      fragdictionUrl: entry.sources?.fragdictionUrl ?? bundled.sources.fragdictionUrl,
    },
  };
};

function loadInitialFromStorage(): FragranceEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const bundledById = new Map(INITIAL_FRAGRANCES.map((item) => [item.id, item]));
        return parsed.map((item: FragranceEntry) => hydrateWithBundledDefaults(item, bundledById));
      }
    }
  } catch (err) {
    console.warn('Could not read local fragrance archive:', err);
  }
  return INITIAL_FRAGRANCES;
}

export function App() {
  const [fragrances, setFragrances] = useState<FragranceEntry[]>(loadInitialFromStorage);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedFragranceId, setSelectedFragranceId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingFragrance, setEditingFragrance] = useState<FragranceEntry | null>(null);
  const [prefillSearchQuery, setPrefillSearchQuery] = useState('');
  const [autoResearchOnOpen, setAutoResearchOnOpen] = useState(false);
  const [isRefreshingPrices, setIsRefreshingPrices] = useState(false);
  const [refreshingSingleId, setRefreshingSingleId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string>(
    'Automatic browser storage active. Sign in with Google to sync across devices.'
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  // Persist locally on every state update
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fragrances));
    } catch (err) {
      console.warn('Could not persist to localStorage:', err);
    }
  }, [fragrances]);

  // Startup Firestore connectivity check & Auth state listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setSyncStatusMessage('Automatic browser storage active. Sign in with Google to sync across devices.');
        return;
      }

      try {
        const cloudEntries = await loadUserFragrances(nextUser.uid);
        if (cloudEntries.length > 0) {
          const bundledById = new Map(INITIAL_FRAGRANCES.map((item) => [item.id, item]));
          const hydrated = cloudEntries
            .map((entry) => hydrateWithBundledDefaults(entry, bundledById))
            .sort((a, b) => a.addedOrder - b.addedOrder);
          setFragrances(hydrated);
          setSyncStatusMessage(`Cloud archive synced (${hydrated.length} fragrances loaded).`);
        } else {
          // Seed current local fragrances into user's Firestore collection
          const current = loadInitialFromStorage();
          for (const item of current) {
            await saveFragranceToCloud(nextUser.uid, { ...item, ownerId: nextUser.uid }, true);
          }
          setSyncStatusMessage('Initialized your private cloud archive with current entries.');
        }
      } catch (err) {
        console.warn('Cloud sync unavailable; continuing with local browser storage:', err);
        setSyncStatusMessage(
          'Signed in, using local browser storage (cloud rules deployment pending in Firebase Console).'
        );
      }
    });
    return unsub;
  }, []);

  const persistEntryToCloud = async (entry: FragranceEntry, isNew: boolean) => {
    if (!user) return;
    try {
      await saveFragranceToCloud(user.uid, { ...entry, ownerId: user.uid }, isNew);
      setSyncStatusMessage(`Last synced to cloud at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`);
    } catch (err) {
      console.warn('Cloud write skipped; local copy preserved:', err);
    }
  };

  const handleSaveReview = (fragranceId: string, updatedReview: PersonalReview) => {
    let targetEntry: FragranceEntry | null = null;
    setFragrances((prev) =>
      prev.map((f) => {
        if (f.id !== fragranceId) return f;
        targetEntry = { ...f, review: updatedReview };
        return targetEntry;
      })
    );
    if (targetEntry) {
      persistEntryToCloud(targetEntry, false);
      triggerHaptic('success');
      showToast('Personal review saved');
    }
  };

  const handleToggleFavorite = (id: string) => {
    let updated: FragranceEntry | null = null;
    setFragrances((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        updated = { ...f, isFavorite: !f.isFavorite };
        return updated;
      })
    );
    if (updated) {
      persistEntryToCloud(updated, false);
    }
  };

  const handleChangeStatus = (id: string, status: CollectionStatus) => {
    let updated: FragranceEntry | null = null;
    setFragrances((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        updated = { ...f, collectionStatus: status };
        return updated;
      })
    );
    if (updated) {
      persistEntryToCloud(updated, false);
      showToast(`Marked as ${status}`);
    }
  };

  const handleToggleCompare = (id: string) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSaveFragranceForm = (entry: FragranceEntry, isNew: boolean) => {
    const finalEntry: FragranceEntry = {
      ...entry,
      ownerId: user?.uid || entry.ownerId || 'local',
    };
    setFragrances((prev) => {
      if (isNew) {
        return [...prev, finalEntry];
      }
      return prev.map((f) => (f.id === finalEntry.id ? finalEntry : f));
    });
    persistEntryToCloud(finalEntry, isNew);
    setIsFormOpen(false);
    setEditingFragrance(null);
    setPrefillSearchQuery('');
    setAutoResearchOnOpen(false);
    triggerHaptic('success');
    showToast(isNew ? `${finalEntry.name} added to collection` : `${finalEntry.name} updated`);
  };

  const handleOpenResearchModal = (query: string) => {
    setEditingFragrance(null);
    setPrefillSearchQuery(query);
    setAutoResearchOnOpen(Boolean(query.trim()));
    setIsFormOpen(true);
  };

  const handleDeleteFragrance = async (id: string) => {
    setFragrances((prev) => prev.filter((f) => f.id !== id));
    setCompareIds((prev) => prev.filter((cid) => cid !== id));
    if (selectedFragranceId === id) {
      setSelectedFragranceId(null);
    }
    if (user) {
      try {
        await deleteFragranceFromCloud(user.uid, id);
      } catch (err) {
        console.warn('Cloud delete skipped:', err);
      }
    }
    showToast('Fragrance removed from collection');
  };

  const checkLivePriceForOne = async (f: FragranceEntry): Promise<FragranceEntry> => {
    const response = await fetch('/api/check-price', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: f.name,
        brand: f.brand,
        perfumeNetworkUrl: f.sources.perfumeNetworkUrl,
        whiffCultureUrl: f.sources.whiffCultureUrl,
        secondTheoryUrl: f.sources.secondTheoryUrl,
        fragdictionUrl: f.sources.fragdictionUrl,
      }),
    });
    if (!response.ok) {
      throw new Error('Price check failed');
    }
    const rawPricing = await response.json();
    const { imageUrl: fetchedImageUrl, ...pricing } = rawPricing;
    const quotes = Array.isArray(pricing.retailerQuotes) ? pricing.retailerQuotes : [];
    const findQuoteUrl = (id: string) =>
      quotes.find((q: any) => q.retailerId === id && q.productUrl)?.productUrl || '';

    const updated: FragranceEntry = {
      ...f,
      imageUrl: f.imageUrl || fetchedImageUrl || '',
      pricing,
      sources: {
        ...f.sources,
        perfumeNetworkUrl: findQuoteUrl('perfume_network') || f.sources.perfumeNetworkUrl,
        whiffCultureUrl: findQuoteUrl('whiff_culture') || f.sources.whiffCultureUrl,
        secondTheoryUrl: findQuoteUrl('second_theory') || f.sources.secondTheoryUrl || '',
        fragdictionUrl: findQuoteUrl('fragdiction') || f.sources.fragdictionUrl || '',
      },
    };
    return updated;
  };

  const handleRefreshSinglePrice = async (f: FragranceEntry) => {
    setRefreshingSingleId(f.id);
    try {
      const updated = await checkLivePriceForOne(f);
      setFragrances((prev) => prev.map((item) => (item.id === f.id ? updated : item)));
      persistEntryToCloud(updated, false);
      triggerHaptic('success');
      showToast(
        updated.pricing.sellingPriceInr
          ? `Best price: ₹${updated.pricing.sellingPriceInr.toLocaleString('en-IN')} at ${updated.pricing.retailerName}`
          : 'Live Indian prices checked'
      );
    } catch {
      showToast('Could not reach retailers; keeping last verified prices');
    } finally {
      setRefreshingSingleId(null);
    }
  };

  const handleRefreshAllPrices = async () => {
    setIsRefreshingPrices(true);
    try {
      const updatedList = await Promise.all(
        fragrances.map(async (f) => {
          try {
            return await checkLivePriceForOne(f);
          } catch {
            return f;
          }
        })
      );
      setFragrances(updatedList);
      if (user) {
        for (const item of updatedList) {
          persistEntryToCloud(item, false);
        }
      }
      triggerHaptic('success');
      showToast('Indian retail prices refreshed');
    } finally {
      setIsRefreshingPrices(false);
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.fragrances;
      if (!Array.isArray(list) || list.length === 0) {
        showToast('Invalid backup file format');
        return;
      }
      const valid = list.filter((x: any) => x && typeof x.id === 'string' && typeof x.name === 'string');
      if (valid.length === 0) {
        showToast('No valid fragrance entries found in backup');
        return;
      }
      setFragrances(valid);
      if (user) {
        for (const item of valid) {
          await persistEntryToCloud(item, false);
        }
      }
      triggerHaptic('success');
      showToast(`Restored ${valid.length} fragrances from backup`);
    } catch {
      showToast('Failed to read backup JSON file');
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in with Google');
    } catch (err: any) {
      showToast(err?.message || 'Google sign-in was cancelled');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Signed out');
  };

  const selectedFragrance = selectedFragranceId
    ? fragrances.find((f) => f.id === selectedFragranceId) || null
    : null;

  const reviewedCount = fragrances.filter((f) => isFragranceReviewed(f.review)).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F6F0] text-[#0E1726]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setSelectedFragranceId(null);
          setActiveTab(tab);
        }}
        onAddFragrance={() => {
          setEditingFragrance(null);
          setPrefillSearchQuery('');
          setAutoResearchOnOpen(false);
          setIsFormOpen(true);
        }}
      />

      <main className="flex-1">
        {selectedFragrance ? (
          <FragranceDetailView
            fragrance={selectedFragrance}
            onBack={() => setSelectedFragranceId(null)}
            onSaveReview={handleSaveReview}
            onChangeStatus={handleChangeStatus}
            onToggleFavorite={handleToggleFavorite}
            onEditFragrance={(f) => {
              setEditingFragrance(f);
              setIsFormOpen(true);
            }}
            onDeleteFragrance={handleDeleteFragrance}
            onRefreshPrice={handleRefreshSinglePrice}
            isRefreshingPrice={refreshingSingleId === selectedFragrance.id}
            isSelectedForCompare={compareIds.includes(selectedFragrance.id)}
            onToggleCompare={handleToggleCompare}
            onOpenSources={() => {
              setSelectedFragranceId(null);
              setActiveTab('sources');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardView
                fragrances={fragrances}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onSelectFragrance={(f) => {
                  setSelectedFragranceId(f.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onSelectTab={(tab) => {
                  setActiveTab(tab);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onToggleFavorite={handleToggleFavorite}
                onChangeStatus={handleChangeStatus}
                compareIds={compareIds}
                onToggleCompare={handleToggleCompare}
                onRefreshAllPrices={handleRefreshAllPrices}
                isRefreshingPrices={isRefreshingPrices}
                userEmail={user?.email || null}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                syncStatusMessage={syncStatusMessage}
                onExportJson={() => {
                  exportBackupJson(fragrances);
                  showToast('Backup JSON downloaded');
                }}
                onImportJson={handleImportBackup}
                onResearchOnline={handleOpenResearchModal}
              />
            )}

            {activeTab === 'collection' && (
              <CollectionView
                fragrances={fragrances}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onSelectFragrance={(f) => {
                  setSelectedFragranceId(f.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onToggleFavorite={handleToggleFavorite}
                onChangeStatus={handleChangeStatus}
                compareIds={compareIds}
                onToggleCompare={handleToggleCompare}
                onOpenCompare={() => {
                  setActiveTab('compare');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onAddFragrance={() => {
                  setEditingFragrance(null);
                  setPrefillSearchQuery('');
                  setAutoResearchOnOpen(false);
                  setIsFormOpen(true);
                }}
                onResearchOnline={handleOpenResearchModal}
              />
            )}

            {activeTab === 'compare' && (
              <ComparisonView
                fragrances={fragrances}
                compareIds={compareIds}
                onToggleCompare={handleToggleCompare}
                onClearCompare={() => setCompareIds([])}
                onSelectFragrance={(f) => {
                  setSelectedFragranceId(f.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onSelectTab={(tab) => {
                  setActiveTab(tab);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeTab === 'journal' && (
              <JournalView
                fragrances={fragrances}
                onSaveReview={handleSaveReview}
                onSelectFragrance={(f) => {
                  setSelectedFragranceId(f.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesView
                fragrances={fragrances}
                onRefreshAllPrices={handleRefreshAllPrices}
                isRefreshingPrices={isRefreshingPrices}
                onImportJson={handleImportBackup}
                userEmail={user?.email || null}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                syncStatusMessage={syncStatusMessage}
              />
            )}
          </>
        )}
      </main>

      <Footer
        totalCount={fragrances.length}
        reviewedCount={reviewedCount}
        onSelectTab={(tab) => {
          setSelectedFragranceId(null);
          setActiveTab(tab);
        }}
      />

      {isFormOpen && (
        <FragranceFormModal
          initial={editingFragrance}
          initialSearchQuery={prefillSearchQuery}
          autoResearch={autoResearchOnOpen}
          nextOrder={
            fragrances.length > 0 ? Math.max(...fragrances.map((f) => f.addedOrder)) + 1 : 1
          }
          onClose={() => {
            setIsFormOpen(false);
            setEditingFragrance(null);
            setPrefillSearchQuery('');
            setAutoResearchOnOpen(false);
          }}
          onSave={handleSaveFragranceForm}
        />
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print animate-atelier-toast fixed bottom-5 right-5 z-50 bg-[#101B2E] text-[#FAF8F3] border border-[#C5A76A]/45 px-4 py-3 rounded-lg shadow-[0_14px_32px_-10px_rgba(16,27,46,0.35)] text-xs font-medium"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
