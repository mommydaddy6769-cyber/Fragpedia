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
  signInWithGithub,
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
import { WardrobePlanner } from './components/WardrobePlanner';
import { PriceAlerts } from './components/PriceAlerts';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { DupeFinder } from './components/DupeFinder';
import { CommunityHub } from './components/CommunityHub';
import { ScentDescriptionGenerator } from './components/ScentDescriptionGenerator';

const STORAGE_KEY = 'scent_journal_fragrances_v1';
const ONBOARDED_KEY = 'scent_journal_onboarded_v1';
const HERO_IMAGES_KEY = 'scent_journal_hero_images_v1';
const LAST_HERO_ID_KEY = 'scent_journal_last_hero_id_v1';
const NOTES_AUDIT_KEY = 'scent_journal_notes_audit_v2';
const NOTES_AUDIT_VERSION = 2;
const MEDIA_AUDIT_KEY = 'scent_journal_media_audit_v1';
const MEDIA_AUDIT_VERSION = 4;
const PRICE_AUDIT_KEY = 'scent_journal_price_audit_v1';
const PRICE_AUDIT_VERSION = 2;

const sanitizeBottleImageUrl = (url?: string): string => {
  if (!url) return '';
  const lower = url.toLowerCase();
  // Block Whiff Culture images completely
  if (lower.includes('whiffculture')) return '';
  // Block known AI-generated image domains
  const BLOCKED_IMAGE_DOMAINS = [
    'midjourney.com',
    'dalle.openai.com',
    'stable-diffusion',
    'craiyon.com',
    'artbreeder.com',
    'deepai.org',
    'nightcafe.studio',
    'dreamstudio.ai',
    'leonardo.ai',
    'playground.com',
    'runwayml.com',
    'synthesys.io',
    'picsart.com',
    'canva.com',
    'fotor.com',
  ];
  if (BLOCKED_IMAGE_DOMAINS.some((d) => lower.includes(d))) return '';
  return url;
};

const isCrossBrandPollutedEntry = (entry: FragranceEntry): boolean => {
  const brandLower = (entry.brand || '').toLowerCase();
  const pnUrl = (entry.sources?.perfumeNetworkUrl || '').toLowerCase();
  const fdUrl = (entry.sources?.fragdictionUrl || '').toLowerCase();
  const imgUrl = (entry.imageUrl || '').toLowerCase();
  const belvishUrl = (entry.sources?.belvishUrl || '').toLowerCase();
  const ppUrl = (entry.sources?.perfumePalaceUrl || '').toLowerCase();
  const myntraUrl = (entry.sources?.myntraUrl || '').toLowerCase();

  // Known cross-brand pollution patterns
  const pollutionPatterns: Array<{ brandExclude: string; urlContains: string }> = [
    { brandExclude: 'dior', urlContains: 'dior-homme-sport' },
    { brandExclude: 'dior', urlContains: 'untitleddesign-31' },
    { brandExclude: 'chanel', urlContains: 'allure-homme-sport' },
    { brandExclude: 'creed', urlContains: 'aventus' },
    { brandExclude: 'tom ford', urlContains: 'tobacco-vanille' },
    { brandExclude: 'maison francis kurkdjian', urlContains: 'baccarat-rouge-540' },
    { brandExclude: 'byredo', urlContains: 'gypsy-water' },
    { brandExclude: 'le labo', urlContains: 'santal-33' },
    { brandExclude: 'jo malone', urlContains: 'english-pear-freesia' },
    { brandExclude: 'kayali', urlContains: 'vanilla-28' },
    { brandExclude: 'armani', urlContains: 'acqua-di-gio' },
    { brandExclude: 'versace', urlContains: 'eros' },
    { brandExclude: 'paco rabanne', urlContains: '1-million' },
    { brandExclude: 'yves saint laurent', urlContains: 'la-nuit-de-l-homme' },
    { brandExclude: 'jean paul gaultier', urlContains: 'le-male' },
    { brandExclude: 'paco rabanne', urlContains: 'invictus' },
    { brandExclude: 'azzzaro', urlContains: 'wanted' },
    { brandExclude: 'rasasi', urlContains: 'hawas' },
    { brandExclude: 'afnan', urlContains: 'supremacy' },
    { brandExclude: 'lattafa', urlContains: 'khamrah' },
    { brandExclude: 'arabiyat', urlContains: 'marwa' },
    { brandExclude: 'azzaro', urlContains: 'the-most-wanted' },
    { brandExclude: 'azzaro', urlContains: 'wanted-by-night' },
  ];

  const allUrls = [pnUrl, fdUrl, imgUrl, belvishUrl, ppUrl, myntraUrl];
  for (const pattern of pollutionPatterns) {
    if (!brandLower.includes(pattern.brandExclude)) {
      for (const u of allUrls) {
        if (u && u.includes(pattern.urlContains)) {
          return true;
        }
      }
    }
  }
  return false;
};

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
      if (parsed && typeof parsed === 'object') {
        const cleaned: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && !v.toLowerCase().includes('whiffculture.')) {
            cleaned[k] = v;
          }
        }
        return cleaned;
      }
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

const loadMediaAuditMap = (): Record<string, number> => {
  try {
    const raw = localStorage.getItem(MEDIA_AUDIT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
};

const loadPriceAuditMap = (): Record<string, number> => {
  try {
    const raw = localStorage.getItem(PRICE_AUDIT_KEY);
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
  const cleanCurrent = sanitizeBottleImageUrl(entry.imageUrl);
  if (!cleanCurrent) return defaultPnImg;
  if (cleanCurrent.includes('bottle_') && defaultPnImg) {
    return defaultPnImg;
  }
  return cleanCurrent;
};

const PRE_UPGRADE_BACKUP_KEY = 'fragpedia_pre_upgrade_backup_v1';

const isCanonicalFragranticaUrl = (url?: string): boolean => {
  if (!url) return false;
  return /^https?:\/\/(?:www\.)?fragrantica\.com\/perfume\/[^/]+\/[^/]+-\d{3,7}\.html(?:[?#].*)?$/i.test(
    url.trim()
  );
};

const sanitizeLegacyPricingAndSources = (entry: FragranceEntry): { entry: FragranceEntry; changed: boolean } => {
  let changed = false;
  const rawSources: any = entry.sources || {};
  const hadWhiffKey = 'whiffCultureUrl' in rawSources;
  const rawFragUrl = sanitizeBottleImageUrl(rawSources.fragranticaUrl || '');
  const cleanFragUrl = rawFragUrl.includes('/search/') ? '' : rawFragUrl;
  const canonicalFrag = isCanonicalFragranticaUrl(cleanFragUrl);

  const rawQuotes = Array.isArray(entry.pricing?.retailerQuotes) ? entry.pricing.retailerQuotes : [];
  const filteredQuotes = rawQuotes.filter((q: any) => q && q.retailerId !== 'whiff_culture');
  if (filteredQuotes.length !== rawQuotes.length) changed = true;

  let pricing = entry.pricing;
  if ((pricing?.primarySource as string) === 'whiff_culture') {
    changed = true;
    const replacement =
      filteredQuotes.find((q) => q.stockStatus === 'in_stock' && q.sellingPriceInr !== null) ||
      filteredQuotes.find((q) => q.sellingPriceInr !== null);
    pricing = replacement
      ? {
          ...pricing,
          primarySource: replacement.retailerId,
          retailerName: replacement.retailerName,
          sellingPriceInr: replacement.sellingPriceInr,
          originalPriceInr: replacement.originalPriceInr,
          bottleSize: replacement.bottleSize || pricing.bottleSize,
          stockStatus: replacement.stockStatus,
          productUrl: sanitizeBottleImageUrl(replacement.productUrl),
          retailerQuotes: filteredQuotes,
        }
      : {
          ...pricing,
          primarySource: 'unavailable',
          retailerName: 'Unavailable',
          sellingPriceInr: null,
          originalPriceInr: null,
          stockStatus: 'unavailable',
          productUrl: '',
          retailerQuotes: filteredQuotes,
        };
  } else if (filteredQuotes.length !== rawQuotes.length || (pricing?.productUrl || '').toLowerCase().includes('whiffculture.')) {
    changed = true;
    pricing = {
      ...pricing,
      productUrl: sanitizeBottleImageUrl(pricing.productUrl),
      retailerQuotes: filteredQuotes,
    };
  }

  const nextSources: FragranceEntry['sources'] = {
    fragranticaUrl: cleanFragUrl,
    fragranticaVerified: canonicalFrag && Boolean(rawSources.fragranticaVerified ?? true),
    belvishUrl: sanitizeBottleImageUrl(rawSources.belvishUrl),
    perfumePalaceUrl: sanitizeBottleImageUrl(rawSources.perfumePalaceUrl),
    myntraUrl: sanitizeBottleImageUrl(rawSources.myntraUrl),
    perfumeNetworkUrl: sanitizeBottleImageUrl(rawSources.perfumeNetworkUrl),
    secondTheoryUrl: sanitizeBottleImageUrl(rawSources.secondTheoryUrl),
    fragdictionUrl: sanitizeBottleImageUrl(rawSources.fragdictionUrl),
    noteSourceLabel: rawSources.noteSourceLabel || 'Manual Entry',
  };

  if (
    hadWhiffKey ||
    cleanFragUrl !== rawSources.fragranticaUrl ||
    nextSources.fragranticaVerified !== Boolean(rawSources.fragranticaVerified)
  ) {
    changed = true;
  }

  return {
    entry: changed ? { ...entry, pricing, sources: nextSources } : entry,
    changed,
  };
};

const hydrateWithBundledDefaults = (
  entry: FragranceEntry,
  bundledById: Map<string, FragranceEntry>
): { entry: FragranceEntry; changed: boolean } => {
  const sanitizedBase = sanitizeLegacyPricingAndSources(entry);
  const cleanEntry = sanitizedBase.entry;
  const bundled = bundledById.get(cleanEntry.id);
  const resolvedImageUrl = resolvePerfumeNetworkImage(
    cleanEntry,
    new Map(Array.from(bundledById.entries()).map(([k, v]) => [k, v.imageUrl]))
  );

  if (!bundled) {
    if (isCrossBrandPollutedEntry(cleanEntry)) {
      const cleanedImg = cleanEntry.imageUrl?.toLowerCase().includes('untitleddesign-31') ? '' : resolvedImageUrl;
      return {
        entry: {
          ...cleanEntry,
          imageUrl: cleanedImg,
          pricing: {
            primarySource: 'unavailable',
            retailerName: 'Unavailable',
            sellingPriceInr: null,
            originalPriceInr: null,
            bottleSize: cleanEntry.bottleSize || '100ml',
            stockStatus: 'unavailable',
            productUrl: '',
            fallbackChecked: false,
            lastChecked: new Date().toISOString().slice(0, 10),
          },
          sources: {
            ...cleanEntry.sources,
            perfumeNetworkUrl: '',
            fragdictionUrl: '',
          },
        },
        changed: true,
      };
    }
    return {
      entry: resolvedImageUrl !== cleanEntry.imageUrl ? { ...cleanEntry, imageUrl: resolvedImageUrl } : cleanEntry,
      changed: sanitizedBase.changed || resolvedImageUrl !== cleanEntry.imageUrl,
    };
  }

  // For bundled fragrances (the first 4), only fill in missing/empty data
  // NEVER overwrite user-provided data with bundled defaults
  const hasUserNotes = cleanEntry.notes &&
    (cleanEntry.notes.top.length > 0 || cleanEntry.notes.heart.length > 0 || cleanEntry.notes.base.length > 0);
  const hasUserCategory = cleanEntry.category && cleanEntry.category.trim().length > 0 && cleanEntry.category !== 'Unclassified';
  const hasUserImage = cleanEntry.imageUrl && cleanEntry.imageUrl.trim().length > 0;
  const hasUserWeather = cleanEntry.weatherSuitability &&
    (cleanEntry.weatherSuitability.hotWeather?.trim() ||
     cleanEntry.weatherSuitability.coldWeather?.trim() ||
     cleanEntry.weatherSuitability.communityNote?.trim() ||
     cleanEntry.weatherSuitability.editorialNote?.trim());
  const hasUserPricing = cleanEntry.pricing &&
    cleanEntry.pricing.sellingPriceInr !== null &&
    cleanEntry.pricing.sellingPriceInr > 0;
  const hasUserSourceLabel = cleanEntry.sources?.noteSourceLabel &&
    cleanEntry.sources.noteSourceLabel !== 'Manual Entry' &&
    cleanEntry.sources.noteSourceLabel !== 'Fragrantica · Manual Entry';

  const hasMultiQuotes = Array.isArray(cleanEntry.pricing?.retailerQuotes) && cleanEntry.pricing.retailerQuotes.length >= 3;

  // Only update if data is missing/empty - never overwrite user input
  const updated: FragranceEntry = {
    ...cleanEntry,
    // Only use resolved image if user has no image
    imageUrl: hasUserImage ? cleanEntry.imageUrl : (resolvedImageUrl || cleanEntry.imageUrl),
    // Only update category if user hasn't set one
    category: hasUserCategory ? cleanEntry.category : bundled.category,
    // Only update notes if user hasn't entered any
    notes: hasUserNotes ? cleanEntry.notes : bundled.notes,
    // Only update weather if user hasn't provided any
    weatherSuitability: hasUserWeather ? cleanEntry.weatherSuitability : bundled.weatherSuitability,
    // Preserve user pricing if they have live quotes or manual price
    pricing: (hasMultiQuotes || hasUserPricing) ? cleanEntry.pricing : bundled.pricing,
    sources: {
      ...cleanEntry.sources,
      // Only update Fragrantica URL if it's canonical and user doesn't have a verified one
      fragranticaUrl: cleanEntry.sources.fragranticaVerified ? cleanEntry.sources.fragranticaUrl : (bundled.sources.fragranticaUrl || ''),
      fragranticaVerified: cleanEntry.sources.fragranticaVerified || bundled.sources.fragranticaVerified,
      // Only update note source label if user hasn't customized it
      noteSourceLabel: hasUserSourceLabel ? cleanEntry.sources.noteSourceLabel : bundled.sources.noteSourceLabel,
      // Preserve user's retailer URLs
      secondTheoryUrl: cleanEntry.sources?.secondTheoryUrl ?? bundled.sources.secondTheoryUrl,
      fragdictionUrl: cleanEntry.sources?.fragdictionUrl ?? bundled.sources.fragdictionUrl,
    },
  };

  const changed =
    sanitizedBase.changed ||
    (!hasUserImage && resolvedImageUrl !== cleanEntry.imageUrl) ||
    (!hasUserCategory && cleanEntry.category !== bundled.category) ||
    (!hasUserNotes && !areNotesEqual(cleanEntry.notes, bundled.notes)) ||
    (!hasUserWeather && (
      cleanEntry.weatherSuitability?.hotWeather !== bundled.weatherSuitability.hotWeather ||
      cleanEntry.weatherSuitability?.communityNote !== bundled.weatherSuitability.communityNote
    )) ||
    (!hasMultiQuotes && !hasUserPricing) ||
    (!hasUserSourceLabel && cleanEntry.sources?.noteSourceLabel !== bundled.sources.noteSourceLabel);

  return { entry: updated, changed };
};

function loadInitialFromStorage(): FragranceEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      if (!localStorage.getItem(PRE_UPGRADE_BACKUP_KEY)) {
        try {
          localStorage.setItem(PRE_UPGRADE_BACKUP_KEY, raw);
        } catch {
          // Ignore quota errors while saving optional backup
        }
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const bundledById = new Map(INITIAL_FRAGRANCES.map((item) => [item.id, item]));
        return parsed.map((item: FragranceEntry) => hydrateWithBundledDefaults(item, bundledById).entry);
      }
    }
  } catch (err) {
    console.warn('Could not read local fragrance archive:', err);
  }
  return [];
}

function loadInitialOnboardingState(): boolean {
  try {
    if (localStorage.getItem(ONBOARDED_KEY) === 'true') return true;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return true;
    }
  } catch {
    // Ignore storage read errors
  }
  return false;
}

export function App() {
  const [fragrances, setFragrances] = useState<FragranceEntry[]>(loadInitialFromStorage);
  const [isOnboarded, setIsOnboarded] = useState<boolean>(loadInitialOnboardingState);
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
    'Automatic browser storage active. Sign in with Google or GitHub to sync across devices.'
  );
  const inFlightVerifyRef = useRef<Set<string>>(new Set());
  const inFlightMediaRef = useRef<Set<string>>(new Set());
  const inFlightPriceRef = useRef<Set<string>>(new Set());
  const isAuditRunningRef = useRef<boolean>(false);
  const knownCloudIdsRef = useRef<Set<string>>(new Set());
  const fragrancesRef = useRef<FragranceEntry[]>(fragrances);
  fragrancesRef.current = fragrances;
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
    if (fragrances.length > 0 && !isOnboarded) {
      setIsOnboarded(true);
    }
  }, [fragrances, isOnboarded]);

  useEffect(() => {
    try {
      localStorage.setItem(ONBOARDED_KEY, isOnboarded ? 'true' : 'false');
    } catch {
      // Ignore storage write errors
    }
  }, [isOnboarded]);

  useEffect(() => {
    try {
      localStorage.setItem(HERO_IMAGES_KEY, JSON.stringify(heroImagesById));
    } catch (err) {
      console.warn('Could not persist hero media cache:', err);
    }
  }, [heroImagesById]);

  // Keep heroFragranceId valid if the active hero entry is deleted
  useEffect(() => {
    if (fragrances.length === 0) {
      if (heroFragranceId !== null) setHeroFragranceId(null);
      return;
    }
    if (!heroFragranceId || !fragrances.some((f) => f.id === heroFragranceId)) {
      setHeroFragranceId(pickShuffledHeroId(fragrances, heroImagesById));
    }
  }, [fragrances, heroFragranceId, heroImagesById]);

  const persistEntryToCloud = async (entry: FragranceEntry, isNewHint: boolean) => {
    const activeUser = userRef.current;
    if (!activeUser) return;
    const isNew = isNewHint || !knownCloudIdsRef.current.has(entry.id);
    try {
      await saveFragranceToCloud(activeUser.uid, { ...entry, ownerId: activeUser.uid }, isNew);
      knownCloudIdsRef.current.add(entry.id);
      setSyncStatusMessage(
        `Last synced to cloud at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
      );
    } catch (err) {
      console.warn('Cloud write skipped; local copy preserved:', err);
    }
  };

  // Startup Firestore connectivity check & Auth state listener (Google & GitHub)
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      userRef.current = nextUser;
      if (!nextUser) {
        knownCloudIdsRef.current = new Set();
        setSyncStatusMessage(
          'Automatic browser storage active. Sign in with Google or GitHub to sync across devices.'
        );
        return;
      }

      try {
        const cloudEntries = await loadUserFragrances(nextUser.uid);
        if (cloudEntries.length > 0) {
          const cloudIds = new Set(cloudEntries.map((item) => item.id));
          knownCloudIdsRef.current = cloudIds;
          const bundledById = new Map(INITIAL_FRAGRANCES.map((item) => [item.id, item]));
          const hydratedResults = cloudEntries.map((entry) =>
            hydrateWithBundledDefaults(entry, bundledById)
          );
          const localOnly = fragrancesRef.current
            .filter((localItem) => !cloudIds.has(localItem.id))
            .map((localItem) => ({
              entry: hydrateWithBundledDefaults(localItem, bundledById).entry,
              changed: true,
              isNewCloud: true,
            }));

          const merged = [
            ...hydratedResults.map((r) => r.entry),
            ...localOnly.map((r) => r.entry),
          ].sort((a, b) => a.addedOrder - b.addedOrder);

          setFragrances(merged);
          setIsOnboarded(true);

          for (const res of hydratedResults) {
            if (res.changed) {
              saveFragranceToCloud(nextUser.uid, { ...res.entry, ownerId: nextUser.uid }, false).catch(
                () => {}
              );
            }
          }
          for (const item of localOnly) {
            saveFragranceToCloud(nextUser.uid, { ...item.entry, ownerId: nextUser.uid }, true)
              .then(() => {
                knownCloudIdsRef.current.add(item.entry.id);
              })
              .catch(() => {});
          }
          setSyncStatusMessage(`Cloud archive synced (${merged.length} fragrances loaded).`);
        } else {
          knownCloudIdsRef.current = new Set();
          const currentLocal = fragrancesRef.current;
          if (currentLocal.length > 0) {
            for (const item of currentLocal) {
              await saveFragranceToCloud(nextUser.uid, { ...item, ownerId: nextUser.uid }, true);
              knownCloudIdsRef.current.add(item.id);
            }
            setSyncStatusMessage(
              `Initialized your private cloud archive with ${currentLocal.length} saved entries.`
            );
          } else {
            setSyncStatusMessage('Connected to cloud archive. Add your first fragrance to start syncing.');
          }
        }
      } catch (err) {
        console.warn('Cloud sync unavailable; continuing with local browser storage:', err);
        setSyncStatusMessage(
          'Signed in, using local browser storage (verify account email or check Firebase rules to enable cloud sync).'
        );
      }
    });
    return unsub;
  }, []);

  // Automatic verification & enrichment of ALL fragrances missing Fragrantica notes, images, or prices
  const enrichmentSignature = fragrances
    .map((f) => `${f.id}:${Boolean(f.imageUrl)}:${f.pricing?.sellingPriceInr ?? 'null'}`)
    .join('|');

  const isMountedRef = useRef<boolean>(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isAuditRunningRef.current || fragrances.length === 0) return;

    const auditAndHydrateAllEntries = async () => {
      isAuditRunningRef.current = true;
      try {
        const auditMap = loadNotesAuditMap();
        const mediaAuditMap = loadMediaAuditMap();
        const priceAuditMap = loadPriceAuditMap();

        const targets = fragrancesRef.current.filter((f) => {
          const isBundled = BUNDLED_IDS.has(f.id);
          const hasAnyNotes = f.notes.top.length + f.notes.heart.length + f.notes.base.length > 0;
          const needsNotesAudit = !isBundled && ((auditMap[f.id] || 0) < NOTES_AUDIT_VERSION || !hasAnyNotes);
          const cachedHero = heroImagesById[f.id];
          const needsMediaAudit = (mediaAuditMap[f.id] || 0) < MEDIA_AUDIT_VERSION;
          const needsMediaLookup = !f.imageUrl || cachedHero === undefined || needsMediaAudit;
          const hasMissingPrice =
            f.pricing?.sellingPriceInr === null ||
            f.pricing?.sellingPriceInr === undefined ||
            f.pricing?.stockStatus === 'unavailable';
          const needsPriceLookup = hasMissingPrice && (priceAuditMap[f.id] || 0) < PRICE_AUDIT_VERSION;
          return needsNotesAudit || needsMediaLookup || needsPriceLookup;
        });

        if (targets.length === 0) return;

        const updatedNotesNames: string[] = [];
        let enrichedMediaOrPriceCount = 0;

        for (const f of targets) {
          if (!isMountedRef.current) break;

          let latestEntry = f;
          let entryModified = false;
          const isBundled = BUNDLED_IDS.has(f.id);
          const hasAnyNotes = f.notes.top.length + f.notes.heart.length + f.notes.base.length > 0;
          const needsNotesAudit = !isBundled && ((auditMap[f.id] || 0) < NOTES_AUDIT_VERSION || !hasAnyNotes);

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
                const hasVerifiedNotes =
                  (verified?.notes?.top?.length || 0) +
                    (verified?.notes?.heart?.length || 0) +
                    (verified?.notes?.base?.length || 0) >
                  0;

                if (hasVerifiedNotes) {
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
                    updatedNotesNames.push(f.name);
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
          const needsMediaAudit = (mediaAuditMap[f.id] || 0) < MEDIA_AUDIT_VERSION;
          const needsMediaLookup = !latestEntry.imageUrl || cachedHero === undefined || needsMediaAudit;
          if (needsMediaLookup && !inFlightMediaRef.current.has(f.id) && isMountedRef.current) {
            inFlightMediaRef.current.add(f.id);
            try {
              const imgResp = await fetch('/api/find-fragrance-images', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  name: latestEntry.name,
                  brand: latestEntry.brand,
                  currentImageUrl: latestEntry.imageUrl,
                  fragranticaUrl: latestEntry.sources?.fragranticaUrl,
                }),
              });
              if (imgResp.ok) {
                const media = await imgResp.json();
                const nextHero = media?.heroImageUrl ? String(media.heroImageUrl) : '__none__';
                setHeroImagesById((prev) => ({ ...prev, [f.id]: nextHero }));
                if (media?.imageUrl && String(media.imageUrl) !== latestEntry.imageUrl) {
                  latestEntry = { ...latestEntry, imageUrl: String(media.imageUrl) };
                  entryModified = true;
                  enrichedMediaOrPriceCount += 1;
                }
                if (media?.fragranticaUrl && !latestEntry.sources?.fragranticaVerified && isCanonicalFragranticaUrl(String(media.fragranticaUrl))) {
                  latestEntry = {
                    ...latestEntry,
                    sources: {
                      ...latestEntry.sources,
                      fragranticaUrl: String(media.fragranticaUrl),
                      fragranticaVerified: true,
                    },
                  };
                  entryModified = true;
                }
                if (latestEntry.imageUrl) {
                  mediaAuditMap[f.id] = MEDIA_AUDIT_VERSION;
                  try {
                    localStorage.setItem(MEDIA_AUDIT_KEY, JSON.stringify(mediaAuditMap));
                  } catch {
                    // Ignore storage errors
                  }
                }
              }
            } catch {
              // Skip media lookup error cleanly
            } finally {
              inFlightMediaRef.current.delete(f.id);
            }
          }

          const hasMissingPrice =
            latestEntry.pricing?.sellingPriceInr === null ||
            latestEntry.pricing?.sellingPriceInr === undefined ||
            latestEntry.pricing?.stockStatus === 'unavailable';
          const needsPriceLookup = hasMissingPrice && (priceAuditMap[f.id] || 0) < PRICE_AUDIT_VERSION;
          if (needsPriceLookup && !inFlightPriceRef.current.has(f.id) && isMountedRef.current) {
            inFlightPriceRef.current.add(f.id);
            try {
              const pricedEntry = await checkLivePriceForOne(latestEntry);
              priceAuditMap[f.id] = PRICE_AUDIT_VERSION;
              try {
                localStorage.setItem(PRICE_AUDIT_KEY, JSON.stringify(priceAuditMap));
              } catch {
                // Ignore storage errors
              }
              if (
                pricedEntry.pricing?.sellingPriceInr !== latestEntry.pricing?.sellingPriceInr ||
                pricedEntry.imageUrl !== latestEntry.imageUrl
              ) {
                latestEntry = pricedEntry;
                entryModified = true;
                enrichedMediaOrPriceCount += 1;
              }
            } catch {
              // Keep existing pricing gracefully if retailers/quota unavailable
            } finally {
              inFlightPriceRef.current.delete(f.id);
            }
          }

          if (entryModified && isMountedRef.current) {
            setFragrances((prev) => prev.map((item) => (item.id === f.id ? latestEntry : item)));
            persistEntryToCloud(latestEntry, false);
          }
        }

        if (isMountedRef.current) {
          if (updatedNotesNames.length > 0) {
            showToast(`Verified Fragrantica notes for ${updatedNotesNames.join(', ')}`);
          } else if (enrichedMediaOrPriceCount > 0) {
            showToast(`Updated images and prices for ${enrichedMediaOrPriceCount} perfume${enrichedMediaOrPriceCount === 1 ? '' : 's'}`);
          }
        }
      } finally {
        isAuditRunningRef.current = false;
      }
    };

    auditAndHydrateAllEntries();
  }, [enrichmentSignature]);

  const handleSaveReview = async (fragranceId: string, updatedReview: PersonalReview) => {
    let targetEntry: FragranceEntry | null = null;
    setFragrances((prev) =>
      prev.map((f) => {
        if (f.id !== fragranceId) return f;
        targetEntry = { ...f, review: updatedReview };
        return targetEntry;
      })
    );
    if (targetEntry) {
      triggerHaptic('success');
      showToast('Personal review saved');
      try {
        await persistEntryToCloud(targetEntry, false);
      } catch (err) {
        console.warn('Cloud sync failed, local copy preserved:', err);
        showToast('Saved locally; cloud sync will retry');
      }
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
    // For bundled fragrances, only update if user hasn't customized the data
    if (bundled) {
      const hasUserNotes = f.notes && (f.notes.top.length > 0 || f.notes.heart.length > 0 || f.notes.base.length > 0);
      const hasUserCategory = f.category && f.category.trim().length > 0 && f.category !== 'Unclassified';
      const hasUserWeather = f.weatherSuitability &&
        (f.weatherSuitability.hotWeather?.trim() || f.weatherSuitability.coldWeather?.trim() ||
         f.weatherSuitability.communityNote?.trim() || f.weatherSuitability.editorialNote?.trim());
      const hasUserSourceLabel = f.sources?.noteSourceLabel &&
        f.sources.noteSourceLabel !== 'Manual Entry' && f.sources.noteSourceLabel !== 'Fragrantica · Manual Entry';

      const updatedEntry: FragranceEntry = {
        ...f,
        category: hasUserCategory ? f.category : bundled.category,
        notes: hasUserNotes ? f.notes : bundled.notes,
        weatherSuitability: hasUserWeather ? f.weatherSuitability : bundled.weatherSuitability,
        sources: {
          ...f.sources,
          fragranticaUrl: f.sources.fragranticaVerified ? f.sources.fragranticaUrl : bundled.sources.fragranticaUrl,
          fragranticaVerified: f.sources.fragranticaVerified || bundled.sources.fragranticaVerified,
          noteSourceLabel: hasUserSourceLabel ? f.sources.noteSourceLabel : bundled.sources.noteSourceLabel,
        },
      };
      return {
        entry: updatedEntry,
        updated: (!hasUserNotes && !areNotesEqual(f.notes, bundled.notes)) ||
                 (!hasUserCategory && f.category !== bundled.category) ||
                 (!hasUserWeather && (
                   f.weatherSuitability?.hotWeather !== bundled.weatherSuitability.hotWeather ||
                   f.weatherSuitability?.communityNote !== bundled.weatherSuitability.communityNote
                 )),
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
            fragranticaUrl: verified.fragranticaUrl || f.sources?.fragranticaUrl,
          }),
        });
        if (mediaResp.ok) {
          const media = await mediaResp.json();
          if (media?.heroImageUrl) {
            setHeroImagesById((prev) => ({ ...prev, [f.id]: String(media.heroImageUrl) }));
          }
          if (media?.imageUrl && String(media.imageUrl) !== nextImageUrl) {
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
        belvishUrl: f.sources.belvishUrl,
        perfumePalaceUrl: f.sources.perfumePalaceUrl,
        myntraUrl: f.sources.myntraUrl,
        perfumeNetworkUrl: f.sources.perfumeNetworkUrl,
        secondTheoryUrl: f.sources.secondTheoryUrl,
        fragdictionUrl: f.sources.fragdictionUrl,
      }),
    });
    if (!response.ok) {
      throw new Error('Price check failed');
    }
    const rawPricing = await response.json();
    const { imageUrl: fetchedImageUrl, ...pricing } = rawPricing;
    const cleanFetchedImage = sanitizeBottleImageUrl(fetchedImageUrl);
    const quotes = Array.isArray(pricing.retailerQuotes) ? pricing.retailerQuotes : [];
    const findQuoteUrl = (id: string) =>
      quotes.find((q: any) => q.retailerId === id && q.productUrl)?.productUrl || '';

    const updated: FragranceEntry = {
      ...f,
      imageUrl: sanitizeBottleImageUrl(f.imageUrl) || cleanFetchedImage || '',
      pricing,
      sources: {
        ...f.sources,
        belvishUrl: findQuoteUrl('belvish') || f.sources.belvishUrl || '',
        perfumePalaceUrl: findQuoteUrl('perfume_palace') || f.sources.perfumePalaceUrl || '',
        myntraUrl: findQuoteUrl('myntra') || f.sources.myntraUrl || '',
        perfumeNetworkUrl: findQuoteUrl('perfume_network') || f.sources.perfumeNetworkUrl,
        secondTheoryUrl: findQuoteUrl('second_theory') || f.sources.secondTheoryUrl || '',
        fragdictionUrl: findQuoteUrl('fragdiction') || f.sources.fragdictionUrl || '',
      },
    };
    return updated;
  };

  const handleRefreshSinglePrice = async (f: FragranceEntry) => {
    setRefreshingSingleId(f.id);
    try {
      let updated = await checkLivePriceForOne(f);
      if (!updated.imageUrl) {
        try {
          const imgResp = await fetch('/api/find-fragrance-images', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: updated.name,
              brand: updated.brand,
              currentImageUrl: updated.imageUrl,
              fragranticaUrl: updated.sources?.fragranticaUrl,
            }),
          });
          if (imgResp.ok) {
            const media = await imgResp.json();
            if (media?.imageUrl) {
              updated = { ...updated, imageUrl: String(media.imageUrl) };
            }
            if (media?.heroImageUrl) {
              setHeroImagesById((prev) => ({ ...prev, [updated.id]: String(media.heroImageUrl) }));
            }
          }
        } catch {
          // Non-fatal
        }
      }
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
      const updatedList: FragranceEntry[] = [];
      for (const f of fragrances) {
        try {
          let updated = await checkLivePriceForOne(f);
          if (!updated.imageUrl) {
            try {
              const imgResp = await fetch('/api/find-fragrance-images', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  name: updated.name,
                  brand: updated.brand,
                  currentImageUrl: updated.imageUrl,
                  fragranticaUrl: updated.sources?.fragranticaUrl,
                }),
              });
              if (imgResp.ok) {
                const media = await imgResp.json();
                if (media?.imageUrl) {
                  updated = { ...updated, imageUrl: String(media.imageUrl) };
                }
                if (media?.heroImageUrl) {
                  setHeroImagesById((prev) => ({ ...prev, [updated.id]: String(media.heroImageUrl) }));
                }
              }
            } catch {
              // Keep price update even if media lookup fails
            }
          }
          updatedList.push(updated);
        } catch {
          updatedList.push(f);
        }
      }
      setFragrances(updatedList);
      if (user) {
        for (const item of updatedList) {
          persistEntryToCloud(item, false);
        }
      }
      triggerHaptic('success');
      showToast('Prices and missing bottle photos refreshed');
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

  const handleSignInGoogle = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in with Google');
    } catch (err: any) {
      showToast(err?.message || 'Google sign-in was cancelled');
    }
  };

  const handleSignInGithub = async () => {
    try {
      await signInWithGithub();
      showToast('Signed in with GitHub');
    } catch (err: any) {
      showToast(err?.message || 'GitHub sign-in was cancelled');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Signed out');
  };

  const handleLoadStarterShelf = () => {
    const existingIds = new Set(fragrances.map((f) => f.id));
    const missingStarters = INITIAL_FRAGRANCES.filter((item) => !existingIds.has(item.id));
    if (missingStarters.length === 0) {
      setIsOnboarded(true);
      showToast('All curated starter fragrances are already in your collection');
      return;
    }
    const maxOrder = fragrances.reduce((max, f) => Math.max(max, f.addedOrder), 0);
    const mergedStarters = missingStarters.map((item, idx) => ({
      ...item,
      ownerId: userRef.current?.uid || item.ownerId || 'local',
      addedOrder: maxOrder + idx + 1,
    }));
    setFragrances((prev) => [...prev, ...mergedStarters]);
    setIsOnboarded(true);
    if (userRef.current) {
      for (const item of mergedStarters) {
        persistEntryToCloud(item, true);
      }
    }
    triggerHaptic('success');
    showToast(`Added ${mergedStarters.length} curated starter fragrance${mergedStarters.length === 1 ? '' : 's'}`);
  };

  const selectedFragrance = selectedFragranceId
    ? fragrances.find((f) => f.id === selectedFragranceId) || null
    : null;

  const activeHeroFragrance =
    (heroFragranceId && fragrances.find((f) => f.id === heroFragranceId)) || fragrances[0] || null;

  const userAccountLabel = user
    ? user.email || user.displayName || user.providerData?.[0]?.displayName || 'Connected Account'
    : null;

  const reviewedCount = fragrances.filter((f) => isFragranceReviewed(f.review)).length;

  const detailBackLabel =
    activeTab === 'collection'
      ? 'Back to Collection'
      : activeTab === 'compare'
        ? 'Back to Compare'
        : activeTab === 'journal'
          ? 'Back to Journal'
          : activeTab === 'sources'
            ? 'Back to Sources'
            : 'Back to Dashboard';

  return (
    <div className="min-h-screen flex flex-col bg-obsidian-900 text-ivory-100">
      <Navbar
        activeTab={activeTab}
        compareCount={compareIds.length}
        isViewingDetail={Boolean(selectedFragrance)}
        onSelectTab={(tab) => {
          setSelectedFragranceId(null);
          setActiveTab(tab);
          document.documentElement.scrollTop = 0;
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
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
            backLabel={detailBackLabel}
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
                isOnboarded={isOnboarded}
                onDismissOnboarding={() => setIsOnboarded(true)}
                onReopenOnboarding={() => setIsOnboarded(false)}
                onLoadStarterShelf={handleLoadStarterShelf}
                onStartManualAdd={() => {
                  setEditingFragrance(null);
                  setPrefillSearchQuery('');
                  setAutoResearchOnOpen(false);
                  setIsFormOpen(true);
                }}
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
                userAccountLabel={userAccountLabel}
                onSignInGoogle={handleSignInGoogle}
                onSignInGithub={handleSignInGithub}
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
                onAddFragrance={() => {
                  setEditingFragrance(null);
                  setPrefillSearchQuery('');
                  setAutoResearchOnOpen(false);
                  setIsFormOpen(true);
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
                userAccountLabel={userAccountLabel}
                onSignInGoogle={handleSignInGoogle}
                onSignInGithub={handleSignInGithub}
                onSignOut={handleSignOut}
                syncStatusMessage={syncStatusMessage}
                onAddFragrance={() => {
                  setEditingFragrance(null);
                  setPrefillSearchQuery('');
                  setAutoResearchOnOpen(false);
                  setIsFormOpen(true);
                }}
              />
            )}

            {activeTab === 'wardrobe' && (
              <WardrobePlanner
                fragrances={fragrances}
                onSelectFragrance={(f) => {
                  setSelectedFragranceId(f.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeTab === 'alerts' && (
              <PriceAlerts
                fragrances={fragrances}
                onSelectFragrance={(f) => {
                  setSelectedFragranceId(f.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeTab === 'analytics' && (
              <AnalyticsDashboard
                fragrances={fragrances}
              />
            )}

            {activeTab === 'community' && (
              <CommunityHub
                fragrances={fragrances}
                onSelectFragrance={(f) => {
                  setSelectedFragranceId(f.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeTab === 'dupes' && (
              <DupeFinder
                fragrances={fragrances}
                onSelectFragrance={(f) => {
                  setSelectedFragranceId(f.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeTab === 'descriptions' && (
              <ScentDescriptionGenerator
                fragrances={fragrances}
                selectedFragrance={selectedFragrance}
                onSelectFragrance={(f) => {
                  setSelectedFragranceId(f.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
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
          className="no-print animate-atelier-toast fixed bottom-5 right-5 z-50 bg-obsidian-800 text-ivory-100 border border-gold-500/45 px-4 py-3 rounded-lg shadow-[0_18px_42px_-12px_rgba(0,0,0,0.75)] text-xs font-medium"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
