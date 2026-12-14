/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { ActiveTab, CollectionStatus, FragranceEntry, PersonalReview } from './types';
import { COLLECTION_CAMPAIGN_MEDIA, INITIAL_FRAGRANCES } from './src/data/initialFragrances';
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
const HERO_IMAGES_KEY = 'scent_journal_hero_images_v1';
const LAST_HERO_ID_KEY = 'scent_journal_last_hero_id_v1';
const NOTES_AUDIT_KEY = 'scent_journal_notes_audit_v2';
const NOTES_AUDIT_VERSION = 2;

const BUNDLED_IDS = new Set(INITIAL_FRAGRANCES.map((item) => item.id));

const areNotesEqual = (a?: FragranceEntry['notes'], b?: FragranceEntry['notes']): boolean => {
  if (!a || !b) return false;
  const join = (arr: string[]) => arr.map((s) => s.trim().toLowerCase()).join('|');
  return join(a.top) === join(b.top) && join(a.heart) === join(b.heart) && join(a.base) === join(b.base);
};

const loadHeroImagesMap = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(HERO_IMAGES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
};

const loadNotesAuditMap = (): Record<string, number> => {
  try {
    const raw = localStorage.getItem(NOTES_AUDIT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
};

const pickShuffledHeroId = (list: FragranceEntry[], heroMap: Record<string, string>): string | null => {
  if (list.length === 0) return null;
  const preferred = list.filter((f) => {
    const extHero = heroMap[f.id];
    return Boolean(
      COLLECTION_CAMPAIGN_MEDIA[f.id] ||
        (extHero && extHero !== '__none__') ||
        f.imageUrl
    );
  });
  const basePool = preferred.length > 0 ? preferred : list;
  let lastId = '';
  try {
    lastId = localStorage.getItem(LAST_HERO_ID_KEY) || '';
  } catch {
    // Ignore storage access errors
  }
  const filteredPool = basePool.length > 1 ? basePool.filter((f) => f.id !== lastId) : basePool;
  const chosen = filteredPool[Math.floor(Math.random() * filteredPool.length)] || basePool[0];
  try {
    localStorage.setItem(LAST_HERO_ID_KEY, chosen.id);
  } catch {
    // Ignore storage access errors
  }
  return chosen.id;
};

const resolvePerfumeNetworkImage = (entry: FragranceEntry, bundledMap: Map<string, string>): string => {
  const defaultPnImg = bundledMap.get(entry.id) || '';
  if (!entry.imageUrl) return defaultPnImg;
  if (entry.imageUrl.includes('bottle_') && defaultPnImg) {
    return defaultPnImg;
  }
  return entry.imageUrl;
};

const hydrateWithBundledDefaults = (
  entry: FragranceEntry,
  bundledById: Map<string, FragranceEntry>
): { entry: FragranceEntry; changed: boolean } => {
  const bundled = bundledById.get(entry.id);
  const resolvedImageUrl = resolvePerfumeNetworkImage(
    entry,
    new Map(Array.from(bundledById.entries()).map(([k, v]) => [k, v.imageUrl]))
  );
  if (!bundled) {
    return {
      entry: resolvedImageUrl !== entry.imageUrl ? { ...entry, imageUrl: resolvedImageUrl } : entry,
      changed: resolvedImageUrl !== entry.imageUrl,
    };
  }
  const hasMultiQuotes = Array.isArray(entry.pricing?.retailerQuotes) && entry.pricing.retailerQuotes.length >= 4;
  const notesStale = !areNotesEqual(entry.notes, bundled.notes);
  const categoryStale = entry.category !== bundled.category;
  const sourceLabelStale = entry.sources?.noteSourceLabel !== bundled.sources.noteSourceLabel;
  const weatherStale =
    entry.weatherSuitability?.hotWeather !== bundled.weatherSuitability.hotWeather ||
    entry.weatherSuitability?.communityNote !== bundled.weatherSuitability.communityNote;

  const updated: FragranceEntry = {
    ...entry,
    imageUrl: resolvedImageUrl,
    category: bundled.category,
    notes: bundled.notes,
    weatherSuitability: weatherStale ? bundled.weatherSuitability : entry.weatherSuitability,
    pricing: hasMultiQuotes ? entry.pricing : bundled.pricing,
    sources: {
      ...entry.sources,
      fragranticaUrl: bundled.sources.fragranticaUrl || entry.sources?.fragranticaUrl || '',
      fragranticaVerified: bundled.sources.fragranticaVerified,
      noteSourceLabel: bundled.sources.noteSourceLabel,
      secondTheoryUrl: entry.sources?.secondTheoryUrl ?? bundled.sources.secondTheoryUrl,
      fragdictionUrl: entry.sources?.fragdictionUrl ?? bundled.sources.fragdictionUrl,
    },
  };

  const changed =
    resolvedImageUrl !== entry.imageUrl ||
    !hasMultiQuotes ||
    notesStale ||
    categoryStale ||
    sourceLabelStale ||
    weatherStale;

  return { entry: updated, changed };
};

function loadInitialFromStorage(): FragranceEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const bundledById = new Map(INITIAL_FRAGRANCES.map((item) => [item.id, item]));
        return parsed.map((item: FragranceEntry) => hydrateWithBundledDefaults(item, bundledById).entry);
      }
    }
  } catch (err) {
    console.warn('Could not read local fragrance archive:', err);
  }
  return INITIAL_FRAGRANCES;
}

export function App() {
  const [fragrances, setFragrances] = useState<FragranceEntry[]>(loadInitialFromStorage);
  const [heroImagesById, setHeroImagesById] = useState<Record<string, string>>(loadHeroImagesMap);
  const [heroFragranceId, setHeroFragranceId] = useState<string | null>(() =>
    pickShuffledHeroId(loadInitialFromStorage(), loadHeroImagesMap())
  );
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
  const [isVerifyingAllNotes, setIsVerifyingAllNotes] = useState(false);
  const [verifyingNotesId, setVerifyingNotesId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string>(
    'Automatic browser storage active. Sign in with Google to sync across devices.'
  );
  const inFlightVerifyRef = useRef<Set<string>>(new Set());
  const inFlightMediaRef = useRef<Set<string>>(new Set());
  const userRef = useRef<User | null>(null);
  userRef.current = user;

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

  useEffect(() => {
    try {
      localStorage.setItem(HERO_IMAGES_KEY, JSON.stringify(heroImagesById));
    } catch (err) {
      console.warn('Could not persist hero media cache:', err);
    }
  }, [heroImagesById]);

  // Keep heroFragranceId valid if the active hero entry is deleted
  useEffect(() => {
    if (fragrances.length > 0 && (!heroFragranceId || !fragrances.some((f) => f.id === heroFragranceId))) {
      setHeroFragranceId(pickShuffledHeroId(fragrances, heroImagesById));
    }
  }, [fragrances, heroFragranceId, heroImagesById]);

  const persistEntryToCloud = async (entry: FragranceEntry, isNew: boolean) => {
    const activeUser = userRef.current;
    if (!activeUser) return;
    try {
      await saveFragranceToCloud(activeUser.uid, { ...entry, ownerId: activeUser.uid }, isNew);
      setSyncStatusMessage(
        `Last synced to cloud at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
      );
    } catch (err) {
      console.warn('Cloud write skipped; local copy preserved:', err);
    }
  };

  // Startup Firestore connectivity check & Auth state listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      userRef.current = nextUser;
      if (!nextUser) {
        setSyncStatusMessage('Automatic browser storage active. Sign in with Google to sync across devices.');
        return;
      }

      try {
        const cloudEntries = await loadUserFragrances(nextUser.uid);
        if (cloudEntries.length > 0) {
          const bundledById = new Map(INITIAL_FRAGRANCES.map((item) => [item.id, item]));
          const hydratedResults = cloudEntries.map((entry) =>
            hydrateWithBundledDefaults(entry, bundledById)
          );
          const hydrated = hydratedResults
            .map((r) => r.entry)
            .sort((a, b) => a.addedOrder - b.addedOrder);
          setFragrances(hydrated);
          for (const res of hydratedResults) {
            if (res.changed) {
              saveFragranceToCloud(nextUser.uid, { ...res.entry, ownerId: nextUser.uid }, false).catch(
                () => {}
              );
            }
          }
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

  // Automatic verification of ALL custom fragrances' Fragrantica notes & media (existing + newly added)
  useEffect(() => {
    let cancelled = false;

    const auditAndHydrateCustomEntries = async () => {
      const auditMap = loadNotesAuditMap();
      const targets = fragrances.filter((f) => {
        if (BUNDLED_IDS.has(f.id)) return false;
        const needsNotesAudit = (auditMap[f.id] || 0) < NOTES_AUDIT_VERSION;
        const cachedHero = heroImagesById[f.id];
        const needsMediaLookup = !f.imageUrl || cachedHero === undefined;
        return needsNotesAudit || needsMediaLookup;
      });

      if (targets.length === 0) return;

      const updatedNames: string[] = [];

      for (const f of targets) {
        if (cancelled) break;

        let latestEntry = f;
        let entryModified = false;
        const needsNotesAudit = (auditMap[f.id] || 0) < NOTES_AUDIT_VERSION;

        if (needsNotesAudit && !inFlightVerifyRef.current.has(f.id)) {
          inFlightVerifyRef.current.add(f.id);
          try {
            const resp = await fetch('/api/verify-notes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: f.name,
                brand: f.brand,
                fragranticaUrl: f.sources?.fragranticaUrl,
              }),
            });

            if (resp.ok) {
              const verified = await resp.json();
              const hasAnyNotes =
                (verified?.notes?.top?.length || 0) +
                  (verified?.notes?.heart?.length || 0) +
                  (verified?.notes?.base?.length || 0) >
                0;

              if (hasAnyNotes) {
                auditMap[f.id] = NOTES_AUDIT_VERSION;
                try {
                  localStorage.setItem(NOTES_AUDIT_KEY, JSON.stringify(auditMap));
                } catch {
                  // Ignore storage errors
                }

                const notesChanged = !areNotesEqual(f.notes, verified.notes);
                const categoryChanged =
                  Boolean(verified.category) && verified.category !== f.category;
                const urlChanged =
                  Boolean(verified.fragranticaUrl) &&
                  verified.fragranticaUrl !== f.sources?.fragranticaUrl;

                if (notesChanged || categoryChanged || urlChanged) {
                  latestEntry = {
                    ...latestEntry,
                    category: verified.category || latestEntry.category,
                    notes: verified.notes,
                    sources: {
                      ...latestEntry.sources,
                      fragranticaUrl: verified.fragranticaUrl || latestEntry.sources.fragranticaUrl,
                      fragranticaVerified: Boolean(verified.fragranticaVerified),
                      noteSourceLabel: verified.noteSourceLabel || latestEntry.sources.noteSourceLabel,
                    },
                  };
                  entryModified = true;
                  updatedNames.push(f.name);
                }
              }
            }
          } catch {
            // Will retry automatically on a future session or manual verify
          } finally {
            inFlightVerifyRef.current.delete(f.id);
          }
        }

        const cachedHero = heroImagesById[f.id];
        const needsMediaLookup = !latestEntry.imageUrl || cachedHero === undefined;
        if (needsMediaLookup && !inFlightMediaRef.current.has(f.id) && !cancelled) {
          inFlightMediaRef.current.add(f.id);
          try {
            const imgResp = await fetch('/api/find-fragrance-images', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: latestEntry.name,
                brand: latestEntry.brand,
                currentImageUrl: latestEntry.imageUrl,
              }),
            });
            if (imgResp.ok) {
              const media = await imgResp.json();
              const nextHero = media?.heroImageUrl ? String(media.heroImageUrl) : '__none__';
              setHeroImagesById((prev) => ({ ...prev, [f.id]: nextHero }));
              if (!latestEntry.imageUrl && media?.imageUrl) {
                latestEntry = { ...latestEntry, imageUrl: String(media.imageUrl) };
                entryModified = true;
              }
            }
          } catch {
            // Skip media lookup error cleanly
          } finally {
            inFlightMediaRef.current.delete(f.id);
          }
        }

        if (entryModified && !cancelled) {
          setFragrances((prev) => prev.map((item) => (item.id === f.id ? latestEntry : item)));
          persistEntryToCloud(latestEntry, false);
        }
      }

      if (!cancelled && updatedNames.length > 0) {
        showToast(`Verified Fragrantica notes for ${updatedNames.join(', ')}`);
      }
    };

    auditAndHydrateCustomEntries();
    return () => {
      cancelled = true;
    };
  }, [fragrances]);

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

  const handleSaveFragranceForm = (entry: FragranceEntry, isNew: boolean, heroImageUrl?: string) => {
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
    if (heroImageUrl) {
      setHeroImagesById((prev) => ({ ...prev, [finalEntry.id]: heroImageUrl }));
    }
    const totalNotes =
      finalEntry.notes.top.length + finalEntry.notes.heart.length + finalEntry.notes.base.length;
    if (totalNotes > 0 && !BUNDLED_IDS.has(finalEntry.id)) {
      try {
        const auditMap = loadNotesAuditMap();
        auditMap[finalEntry.id] = NOTES_AUDIT_VERSION;
        localStorage.setItem(NOTES_AUDIT_KEY, JSON.stringify(auditMap));
      } catch {
        // Ignore storage errors
      }
    }
    persistEntryToCloud(finalEntry, isNew);
    setIsFormOpen(false);
    setEditingFragrance(null);
    setPrefillSearchQuery('');
    setAutoResearchOnOpen(false);
    triggerHaptic('success');
    showToast(isNew ? `${finalEntry.name} added to collection` : `${finalEntry.name} updated`);
  };

  const verifyNotesForOne = async (f: FragranceEntry): Promise<{ entry: FragranceEntry; updated: boolean }> => {
    const bundled = INITIAL_FRAGRANCES.find((b) => b.id === f.id);
    if (bundled) {
      const updatedEntry: FragranceEntry = {
        ...f,
        category: bundled.category,
        notes: bundled.notes,
        weatherSuitability: bundled.weatherSuitability,
        sources: {
          ...f.sources,
          fragranticaUrl: bundled.sources.fragranticaUrl,
          fragranticaVerified: bundled.sources.fragranticaVerified,
          noteSourceLabel: bundled.sources.noteSourceLabel,
        },
      };
      return {
        entry: updatedEntry,
        updated: !areNotesEqual(f.notes, bundled.notes) || f.category !== bundled.category,
      };
    }

    const resp = await fetch('/api/verify-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: f.name,
        brand: f.brand,
        fragranticaUrl: f.sources?.fragranticaUrl,
      }),
    });
    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error(errData?.error || 'Could not verify notes');
    }
    const verified = await resp.json();
    const hasNotes =
      (verified?.notes?.top?.length || 0) +
        (verified?.notes?.heart?.length || 0) +
        (verified?.notes?.base?.length || 0) >
      0;

    if (!hasNotes) {
      return { entry: f, updated: false };
    }

    try {
      const auditMap = loadNotesAuditMap();
      auditMap[f.id] = NOTES_AUDIT_VERSION;
      localStorage.setItem(NOTES_AUDIT_KEY, JSON.stringify(auditMap));
    } catch {
      // Ignore storage errors
    }

    let nextImageUrl = f.imageUrl;
    if (!COLLECTION_CAMPAIGN_MEDIA[f.id] && (!nextImageUrl || !heroImagesById[f.id] || heroImagesById[f.id] === '__none__')) {
      try {
        const mediaResp = await fetch('/api/find-fragrance-images', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: f.name,
            brand: f.brand,
            currentImageUrl: nextImageUrl,
          }),
        });
        if (mediaResp.ok) {
          const media = await mediaResp.json();
          if (media?.heroImageUrl) {
            setHeroImagesById((prev) => ({ ...prev, [f.id]: String(media.heroImageUrl) }));
          }
          if (!nextImageUrl && media?.imageUrl) {
            nextImageUrl = String(media.imageUrl);
          }
        }
      } catch {
        // Ignore non-fatal image lookup errors
      }
    }

    const nextEntry: FragranceEntry = {
      ...f,
      imageUrl: nextImageUrl,
      category: verified.category || f.category,
      notes: verified.notes,
      sources: {
        ...f.sources,
        fragranticaUrl: verified.fragranticaUrl || f.sources.fragranticaUrl,
        fragranticaVerified: Boolean(verified.fragranticaVerified),
        noteSourceLabel: verified.noteSourceLabel || f.sources.noteSourceLabel,
      },
    };

    const changed =
      !areNotesEqual(f.notes, nextEntry.notes) ||
      f.category !== nextEntry.category ||
      f.imageUrl !== nextEntry.imageUrl;
    return { entry: nextEntry, updated: changed };
  };

  const handleVerifySingleNotes = async (f: FragranceEntry) => {
    setVerifyingNotesId(f.id);
    try {
      const { entry, updated } = await verifyNotesForOne(f);
      setFragrances((prev) => prev.map((item) => (item.id === f.id ? entry : item)));
      persistEntryToCloud(entry, false);
      triggerHaptic('success');
      showToast(
        updated
          ? `Updated ${f.name} notes from Fragrantica`
          : `${f.name} notes confirmed accurate`
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not reach Fragrantica right now; try again shortly');
    } finally {
      setVerifyingNotesId(null);
    }
  };

  const handleVerifyAllNotes = async () => {
    setIsVerifyingAllNotes(true);
    let correctedCount = 0;
    try {
      const nextList: FragranceEntry[] = [];
      for (const f of fragrances) {
        try {
          const { entry, updated } = await verifyNotesForOne(f);
          nextList.push(entry);
          if (updated) {
            correctedCount += 1;
            persistEntryToCloud(entry, false);
          }
        } catch {
          nextList.push(f);
        }
      }
      setFragrances(nextList);
      triggerHaptic('success');
      showToast(
        correctedCount > 0
          ? `Verified and updated notes for ${correctedCount} fragrance${correctedCount === 1 ? '' : 's'}`
          : 'All fragrance notes verified against Fragrantica'
      );
    } finally {
      setIsVerifyingAllNotes(false);
    }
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

  const activeHeroFragrance =
    (heroFragranceId && fragrances.find((f) => f.id === heroFragranceId)) || fragrances[0] || null;

  const reviewedCount = fragrances.filter((f) => isFragranceReviewed(f.review)).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#141210]">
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
            onVerifyNotes={handleVerifySingleNotes}
            isVerifyingNotes={verifyingNotesId === selectedFragrance.id}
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
                heroFragrance={activeHeroFragrance}
                heroImagesById={heroImagesById}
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
                onVerifyAllNotes={handleVerifyAllNotes}
                isVerifyingAllNotes={isVerifyingAllNotes}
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
                onVerifyAllNotes={handleVerifyAllNotes}
                isVerifyingAllNotes={isVerifyingAllNotes}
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
          className="no-print animate-atelier-toast fixed bottom-5 right-5 z-50 bg-[#0C0B0A] text-[#FAF7F2] border border-[#E5A93C]/50 px-4 py-3 rounded-lg shadow-[0_14px_32px_-10px_rgba(0,0,0,0.45)] text-xs font-medium"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
