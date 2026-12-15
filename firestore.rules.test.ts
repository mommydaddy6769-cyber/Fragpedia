/**
 * Firestore Security Rules — Dirty Dozen Adversarial & Functional Verification Spec
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`).
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, query, where, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import fs from 'node:fs';

let testEnv: RulesTestEnvironment;

const buildValidEntry = (uid: string, id: string, overrides: Record<string, any> = {}) => ({
  id,
  ownerId: uid,
  name: 'Supremacy Collector Edition',
  brand: 'Afnan',
  imageUrl: 'https://cdn.example.com/bottle.png',
  concentration: 'Eau de Parfum (EDP)',
  bottleSize: '100 ml',
  category: 'Chypre Fruity',
  releaseInfo: '2024',
  collectionStatus: 'owned',
  isFavorite: false,
  notes: {
    top: ['Pineapple', 'Bergamot'],
    heart: ['Orange Blossom', 'Birch'],
    base: ['Oakmoss', 'Ambergris'],
  },
  seasons: {
    summer: 'ideal',
    winter: 'suitable',
    spring: 'ideal',
    autumnMonsoon: 'suitable',
  },
  bestTimeOfDay: ['Daytime', 'Evening'],
  occasions: ['Everyday Signature'],
  weatherSuitability: {
    hotWeather: 'Great',
    coldWeather: 'Suitable',
    communityNote: 'Fresh woody chypre.',
    editorialNote: 'Versatile.',
  },
  pricing: {
    primarySource: 'belvish',
    retailerName: 'Belvish',
    sellingPriceInr: 3450,
    originalPriceInr: 4200,
    bottleSize: '100ml',
    stockStatus: 'in_stock',
    productUrl: 'https://belvish.com/products/afnan-supremacy',
    fallbackChecked: false,
    lastChecked: '2026-12-14',
    retailerQuotes: [
      {
        retailerId: 'belvish',
        retailerName: 'Belvish',
        sellingPriceInr: 3450,
        originalPriceInr: 4200,
        stockStatus: 'in_stock',
        productUrl: 'https://belvish.com/products/afnan-supremacy',
      },
    ],
  },
  sources: {
    fragranticaUrl: 'https://www.fragrantica.com/perfume/Afnan/Supremacy.html',
    fragranticaVerified: true,
    belvishUrl: 'https://belvish.com/products/afnan-supremacy',
    perfumePalaceUrl: '',
    myntraUrl: '',
    perfumeNetworkUrl: '',
    secondTheoryUrl: '',
    fragdictionUrl: '',
    noteSourceLabel: 'Fragrantica · Live Search',
  },
  review: {
    firstSprayImpression: '',
    dryDownExperience: '',
    overallFeeling: '',
    sweetnessLevel: null,
    freshnessLevel: null,
    projection: '',
    longevity: '',
    bestOccasionForMe: '',
    bestWeatherForMe: '',
    finalThoughts: { liked: '', disliked: '', wouldPurchase: '', wouldRecommend: '' },
    personalRating: null,
    reviewDate: '',
    personalNotes: '',
  },
  addedOrder: 1,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
});

export async function runRulesTests() {
  testEnv = await initializeTestEnvironment({
    projectId: 'fragpedia-rules-test',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
  });

  const alice = testEnv.authenticatedContext('userA', { email: 'alice@example.com', email_verified: true });
  const bob = testEnv.authenticatedContext('userB', { email: 'bob@example.com', email_verified: true });
  const unverified = testEnv.authenticatedContext('userC', { email: 'unverified@example.com', email_verified: false });
  const anon = testEnv.unauthenticatedContext();

  // Valid create + update with new Belvish / Perfume Palace / Myntra fields
  await assertSucceeds(setDoc(doc(alice.firestore(), 'users/userA/fragrances/item1'), buildValidEntry('userA', 'item1')));
  await assertSucceeds(
    updateDoc(doc(alice.firestore(), 'users/userA/fragrances/item1'), {
      isFavorite: true,
      updatedAt: serverTimestamp(),
    })
  );

  // 1. Unauthenticated Write
  await assertFails(setDoc(doc(anon.firestore(), 'users/userA/fragrances/item2'), buildValidEntry('userA', 'item2')));
  // 2. Unverified Email Write
  await assertFails(setDoc(doc(unverified.firestore(), 'users/userC/fragrances/item1'), buildValidEntry('userC', 'item1')));
  // 3. Cross-User Get
  await assertFails(getDoc(doc(bob.firestore(), 'users/userA/fragrances/item1')));
  // 4. Cross-User List
  await assertFails(getDocs(query(collection(bob.firestore(), 'users/userA/fragrances'), where('ownerId', '==', 'userA'))));
  // 5. Cross-User Write
  await assertFails(setDoc(doc(bob.firestore(), 'users/userA/fragrances/item2'), buildValidEntry('userA', 'item2')));
  // 6. Owner Spoofing
  await assertFails(setDoc(doc(alice.firestore(), 'users/userA/fragrances/item3'), buildValidEntry('userB', 'item3')));
  // 7. Shadow Field Injection
  await assertFails(setDoc(doc(alice.firestore(), 'users/userA/fragrances/item4'), buildValidEntry('userA', 'item4', { isAdmin: true })));
  // 8. Path ID Poisoning
  await assertFails(setDoc(doc(alice.firestore(), 'users/userA/fragrances/bad$id..'), buildValidEntry('userA', 'bad$id..')));
  // 9. Client Timestamp Forgery
  await assertFails(setDoc(doc(alice.firestore(), 'users/userA/fragrances/item5'), buildValidEntry('userA', 'item5', { createdAt: new Date(0) })));
  // 10. Immutable Field Mutation
  await assertFails(updateDoc(doc(alice.firestore(), 'users/userA/fragrances/item1'), { ownerId: 'userB', updatedAt: serverTimestamp() }));
  // 11. Oversized String Poisoning
  await assertFails(setDoc(doc(alice.firestore(), 'users/userA/fragrances/item6'), buildValidEntry('userA', 'item6', { name: 'a'.repeat(161) })));
  // 12. Unbounded Array Attack
  await assertFails(
    setDoc(
      doc(alice.firestore(), 'users/userA/fragrances/item7'),
      buildValidEntry('userA', 'item7', { notes: { top: Array(21).fill('Bergamot'), heart: [], base: [] } })
    )
  );

  await testEnv.cleanup();
}
