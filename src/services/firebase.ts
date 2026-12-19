/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GithubAuthProvider,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { FragranceEntry } from '../../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const githubProvider = new GithubAuthProvider();
githubProvider.addScope('read:user');
githubProvider.addScope('user:email');

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export async function signInWithGoogle() {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err: any) {
    if (err?.code === 'auth/popup-blocked') {
      throw new Error('Popup was blocked by your browser. Please allow popups and try again.');
    }
    throw err;
  }
}

export async function signInWithGithub() {
  try {
    return await signInWithPopup(auth, githubProvider);
  } catch (err: any) {
    if (err?.code === 'auth/operation-not-allowed') {
      throw new Error(
        'GitHub sign-in needs to be enabled in Firebase Console (Authentication → Sign-in method → GitHub).'
      );
    }
    if (err?.code === 'auth/account-exists-with-different-credential') {
      throw new Error(
        'An account already exists with this email via Google. Please sign in with Google to sync.'
      );
    }
    if (err?.code === 'auth/popup-blocked') {
      throw new Error('Popup was blocked by your browser. Please allow popups and try again.');
    }
    throw err;
  }
}

export async function signOutUser() {
  return signOut(auth);
}

const stripUndefined = (obj: any): any => {
  if (Array.isArray(obj)) return obj.map(stripUndefined);
  if (obj && typeof obj === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out;
  }
  return obj;
};

export async function loadUserFragrances(uid: string): Promise<FragranceEntry[]> {
  const path = `users/${uid}/fragrances`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as FragranceEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveFragranceToCloud(uid: string, entry: FragranceEntry, isNew: boolean) {
  const safeId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `users/${uid}/fragrances/${safeId}`;
  try {
    const ref = doc(db, `users/${uid}/fragrances`, safeId);
    const cleanUrl = (u?: string) => {
      const s = (u || '').trim();
      return s.toLowerCase().includes('whiffculture.') ? '' : s.slice(0, 1000);
    };

    const sanitizedSources = stripUndefined({
      fragranticaUrl: cleanUrl(entry.sources?.fragranticaUrl),
      fragranticaVerified: Boolean(entry.sources?.fragranticaVerified),
      belvishUrl: cleanUrl(entry.sources?.belvishUrl),
      perfumePalaceUrl: cleanUrl(entry.sources?.perfumePalaceUrl),
      myntraUrl: cleanUrl(entry.sources?.myntraUrl),
      perfumeNetworkUrl: cleanUrl(entry.sources?.perfumeNetworkUrl),
      secondTheoryUrl: cleanUrl(entry.sources?.secondTheoryUrl),
      fragdictionUrl: cleanUrl(entry.sources?.fragdictionUrl),
      noteSourceLabel: (entry.sources?.noteSourceLabel || '').slice(0, 160),
    });

    const sanitizedQuotes = Array.isArray(entry.pricing?.retailerQuotes)
      ? entry.pricing.retailerQuotes
          .filter((q) => (q.retailerId as string) !== 'whiff_culture')
          .slice(0, 10)
      : undefined;

    const payload: Record<string, any> = stripUndefined({
      id: safeId,
      ownerId: uid,
      name: entry.name.slice(0, 160),
      brand: entry.brand.slice(0, 120),
      imageUrl: cleanUrl(entry.imageUrl),
      concentration: (entry.concentration || '').slice(0, 80),
      bottleSize: (entry.bottleSize || '').slice(0, 40),
      category: (entry.category || '').slice(0, 80),
      releaseInfo: (entry.releaseInfo || '').slice(0, 240),
      collectionStatus: entry.collectionStatus,
      isFavorite: Boolean(entry.isFavorite),
      notes: {
        top: entry.notes.top.slice(0, 20),
        heart: entry.notes.heart.slice(0, 20),
        base: entry.notes.base.slice(0, 20),
      },
      seasons: entry.seasons,
      bestTimeOfDay: entry.bestTimeOfDay.slice(0, 5),
      occasions: entry.occasions.slice(0, 15),
      weatherSuitability: entry.weatherSuitability,
      pricing: {
        ...entry.pricing,
        primarySource:
          (entry.pricing?.primarySource as string) === 'whiff_culture'
            ? 'unavailable'
            : entry.pricing?.primarySource || 'unavailable',
        productUrl: cleanUrl(entry.pricing?.productUrl),
        retailerQuotes: sanitizedQuotes,
      },
      sources: sanitizedSources,
      review: entry.review,
      addedOrder: entry.addedOrder,
      updatedAt: serverTimestamp(),
    });

    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      try {
        await updateDoc(ref, payload);
      } catch (updateErr: any) {
        if (updateErr?.code === 'not-found') {
          await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
        } else {
          throw updateErr;
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteFragranceFromCloud(uid: string, fragranceId: string) {
  const path = `users/${uid}/fragrances/${fragranceId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/fragrances`, fragranceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
