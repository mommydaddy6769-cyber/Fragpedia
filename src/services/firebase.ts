/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  getDocs,
  setDoc,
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
  return signInWithPopup(auth, googleProvider);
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
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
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
    const payload: Record<string, any> = stripUndefined({
      id: safeId,
      ownerId: uid,
      name: entry.name.slice(0, 160),
      brand: entry.brand.slice(0, 120),
      imageUrl: (entry.imageUrl || '').slice(0, 1000),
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
      pricing: entry.pricing,
      sources: entry.sources,
      review: entry.review,
      addedOrder: entry.addedOrder,
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      payload.createdAt = serverTimestamp();
      await setDoc(ref, payload);
    } else {
      await setDoc(ref, payload, { merge: true });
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
