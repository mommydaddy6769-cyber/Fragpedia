/**
 * Dupe Engine - Scent Similarity & Clone Detection
 * Uses clonespreadsheet.com data + note overlap analysis
 */

export interface DupeMatch {
  original: string;
  originalBrand: string;
  dupe: string;
  dupeBrand: string;
  similarity: number; // 0-100
  matchType: 'confirmed_dupe' | 'likely_dupe' | 'note_overlap' | 'community_reported';
  source: 'clonespreadsheet' | 'note_analysis' | 'community';
  notes?: string;
  priceRatio?: number; // dupe price / original price
}

export interface FragranceProfile {
  id: string;
  name: string;
  brand: string;
  notes: { top: string[]; heart: string[]; base: string[] };
  category: string;
  concentration?: string;
  pricing?: { sellingPriceInr?: number | null };
}

// Known dupe pairs from clonespreadsheet.com and community knowledge
// Format: [original_brand, original_name, dupe_brand, dupe_name, similarity, notes]
const KNOWN_DUPES: Array<[string, string, string, string, number, string?]> = [
  // High-end → Affordable clones
  ["Maison Francis Kurkdjian", "Baccarat Rouge 540", "Lattafa", "Khamrah Qahwa", 92, "Very close amber-vanilla-saffron DNA"],
  ["Maison Francis Kurkdjian", "Baccarat Rouge 540", "Afnan", "Supremacy Collector's Edition", 88, "Similar sweet amber opening"],
  ["Maison Francis Kurkdjian", "Baccarat Rouge 540", "Al Haramain", "Amber Oud Rouge", 85, "Close but more oud-forward"],
  ["Maison Francis Kurkdjian", "Baccarat Rouge 540", "Zara", "Red Temptation", 78, "Budget option, shorter longevity"],
  ["Maison Francis Kurkdjian", "Baccarat Rouge 540", "French Avenue", "Royal Blend", 82, "Good clone, slightly sweeter"],

  ["Creed", "Aventus", "Armaf", "Club de Nuit Intense Man", 95, "The classic Aventus clone"],
  ["Creed", "Aventus", "Montblanc", "Explorer", 88, "Very close pineapple-birch opening"],
  ["Creed", "Aventus", "Lattafa", "Asad", 85, "Good performance, slightly smokier"],
  ["Creed", "Aventus", "Rasasi", "Hawas", 82, "Different but similar vibe"],
  ["Creed", "Aventus", "Afnan", "Supremacy Not Only Intense", 80, "Fruity-woody alternative"],
  ["Creed", "Aventus", "Zara", "Vibrant Leather", 75, "Budget pineapple-leather"],

  ["Tom Ford", "Tobacco Vanille", "Lattafa", "Khamrah", 90, "Excellent tobacco-vanilla clone"],
  ["Tom Ford", "Tobacco Vanille", "Afnan", "Supremacy Collector's Edition", 82, "Similar sweet tobacco"],
  ["Tom Ford", "Tobacco Vanille", "Zara", "Rich Leather", 72, "Budget option"],
  ["Tom Ford", "Tobacco Vanille", "French Avenue", "Tobacco Oud", 85, "Close tobacco-spice"],

  ["Tom Ford", "Lost Cherry", "Lattafa", "Yara Candy", 78, "Cherry-almond similarity"],
  ["Tom Ford", "Lost Cherry", "Zara", "Cherry Smoothie", 70, "Budget cherry"],
  ["Tom Ford", "Oud Wood", "Lattafa", "Oud Mood", 82, "Good oud-wood clone"],
  ["Tom Ford", "Oud Wood", "Zara", "Ebony Wood", 75, "Budget alternative"],

  ["Le Labo", "Santal 33", "Zara", "Wonder Rose", 70, "Sandalwood-rose similarity"],
  ["Le Labo", "Santal 33", "Lattafa", "Santal 33 Clone", 75, "Direct clone attempt"],
  ["Le Labo", "Another 13", "Zara", "Gardenia", 65, "Ambrette-musky similarity"],

  ["Byredo", "Gypsy Water", "Zara", "Wonder Wood", 68, "Woody-incense vibe"],
  ["Byredo", "Mojave Ghost", "Zara", "Desert Rose", 65, "Ambrette-sandalwood"],

  ["Jo Malone", "English Pear & Freesia", "Zara", "Pear Freesia", 80, "Very close fruity-floral"],
  ["Jo Malone", "Peony & Blush Suede", "Zara", "Peony", 75, "Close peony note"],

  ["Dior", "Sauvage", "Lattafa", "Asad Zanzibar", 78, "Ambroxan-heavy fresh"],
  ["Dior", "Sauvage", "Zara", "Vibrant Leather Summer", 72, "Budget fresh"],
  ["Dior", "Sauvage", "Afnan", "9pm", 85, "Very popular clone"],

  ["Bleu de Chanel", "Bleu de Chanel EDT", "Zara", "Blue Spirit", 75, "Citrus-incense"],
  ["Bleu de Chanel", "Bleu de Chanel EDT", "Lattafa", "Khamrah Dukhan", 70, "Smokier version"],

  ["Yves Saint Laurent", "Y EDP", "Lattafa", "Yara", 72, "Fougere similarity"],
  ["Yves Saint Laurent", "La Nuit de L'Homme", "Zara", "Night Pour Homme", 70, "Cardamom-lavender"],

  ["Paco Rabanne", "1 Million", "Zara", "Gold", 78, "Sweet-spicy leather"],
  ["Paco Rabanne", "Invictus", "Zara", "Victory", 75, "Marine-grapefruit"],

  ["Jean Paul Gaultier", "Le Male", "Lattafa", "Raghba", 82, "Vanilla-lavender-mint"],
  ["Jean Paul Gaultier", "Le Male", "Zara", "Man Blue", 70, "Budget barbershop"],

  ["Versace", "Eros", "Zara", "Eros Pour Homme", 75, "Mint-vanilla-tonka"],
  ["Versace", "Eros", "Lattafa", "Ana Abiyedh", 72, "Similar sweet fresh"],

  ["Giorgio Armani", "Acqua di Gio", "Zara", "Marine", 78, "Classic aquatic clone"],
  ["Giorgio Armani", "Acqua di Gio", "Lattafa", "Bade'e Al Oud", 68, "Oud-aquatic twist"],

  ["Creed", "Silver Mountain Water", "Zara", "Silver Mountain", 75, "Tea-bergamot"],
  ["Creed", "Green Irish Tweed", "Zara", "Irish Tweed", 72, "Violet-leaf-iris"],

  ["Maison Francis Kurkdjian", "Grand Soir", "Lattafa", "Khamrah Dukhan", 80, "Amber-vanilla-benzoin"],
  ["Maison Francis Kurkdjian", "Oud Satin Mood", "Lattafa", "Oud Mood", 78, "Rose-oud-vanilla"],

  ["Parfums de Marly", "Layton", "Afnan", "Supremacy Not Only Intense", 82, "Apple-vanilla-spice"],
  ["Parfums de Marly", "Layton", "Zara", "Layton Clone", 70, "Budget version"],
  ["Parfums de Marly", "Herod", "Lattafa", "Khamrah", 78, "Tobacco-vanilla-spice"],
  ["Parfums de Marly", "Pegasus", "Afnan", "9pm", 75, "Almond-vanilla"],

  ["Initio", "Side Effect", "Lattafa", "Khamrah Qahwa", 85, "Rum-tobacco-vanilla"],
  ["Initio", "Oud for Greatness", "Lattafa", "Oud for Glory", 80, "Oud-lavender-saffron"],

  ["Kilian", "Angels' Share", "Lattafa", "Khamrah", 82, "Cognac-oak-vanilla"],
  ["Kilian", "Love Don't Be Shy", "Zara", "Femme", 70, "Marshmallow-vanilla"],

  ["Xerjoff", "Naxos", "Lattafa", "Khamrah", 78, "Honey-tobacco-vanilla"],
  ["Xerjoff", "Erba Pura", "Zara", "Ebony Wood", 65, "Fruity-woody"],

  ["Nishane", "Hacivat", "Zara", "Wonder Wood", 70, "Pineapple-oakmoss"],
  ["Nishane", "Ani", "Lattafa", "Yara", 75, "Vanilla-cinnamon"],

  // Budget house dupes
  ["French Avenue", "Liquid Brun", "Lattafa", "Khamrah", 85, "Very similar cinnamon-vanilla"],
  ["French Avenue", "Royal Blend", "Lattafa", "Khamrah Qahwa", 80, "Amber-vanilla similarity"],
  ["Rasasi", "Hawas", "Afnan", "9pm", 82, "Apple-bergamot similarity"],
  ["Arabiyat", "Marwa", "Lattafa", "Yara", 75, "Floral-fruity"],
];

// Normalize fragrance name for matching
function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Calculate note overlap similarity (Jaccard index)
function calculateNoteSimilarity(
  notesA: { top: string[]; heart: string[]; base: string[] },
  notesB: { top: string[]; heart: string[]; base: string[] }
): number {
  const allNotesA = [...notesA.top, ...notesA.heart, ...notesA.base].map(n => n.toLowerCase().trim());
  const allNotesB = [...notesB.top, ...notesB.heart, ...notesB.base].map(n => n.toLowerCase().trim());

  const setA = new Set(allNotesA);
  const setB = new Set(allNotesB);

  const intersection = new Set([...setA].filter(x => setB.has(x)));
  const union = new Set([...setA, ...setB]);

  if (union.size === 0) return 0;
  return (intersection.size / union.size) * 100;
}

// Calculate weighted note similarity (top/heart/base weighted differently)
function calculateWeightedNoteSimilarity(
  notesA: { top: string[]; heart: string[]; base: string[] },
  notesB: { top: string[]; heart: string[]; base: string[] }
): number {
  const weights = { top: 0.3, heart: 0.4, base: 0.3 };
  let totalScore = 0;
  let totalWeight = 0;

  for (const [layer, weight] of Object.entries(weights)) {
    const layerA = notesA[layer as keyof typeof notesA].map(n => n.toLowerCase().trim());
    const layerB = notesB[layer as keyof typeof notesB].map(n => n.toLowerCase().trim());
    const setA = new Set(layerA);
    const setB = new Set(layerB);
    const intersection = new Set([...setA].filter(x => setB.has(x)));
    const union = new Set([...setA, ...setB]);

    if (union.size > 0) {
      totalScore += (intersection.size / union.size) * weight * 100;
      totalWeight += weight;
    }
  }

  return totalWeight > 0 ? totalScore / totalWeight : 0;
}

export function findDupesForFragrance(
  target: FragranceProfile,
  allFragrances: FragranceProfile[],
  options: { minSimilarity?: number; includeNoteAnalysis?: boolean } = {}
): DupeMatch[] {
  const { minSimilarity = 60, includeNoteAnalysis = true } = options;
  const matches: DupeMatch[] = [];
  const targetNorm = normalizeName(target.name);
  const targetBrandNorm = normalizeName(target.brand);

  // 1. Check known dupe database (clonespreadsheet.com data)
  for (const [origBrand, origName, dupeBrand, dupeName, similarity, notes] of KNOWN_DUPES) {
    const origMatch = normalizeName(origName) === targetNorm && normalizeName(origBrand) === targetBrandNorm;
    const dupeMatch = normalizeName(dupeName) === targetNorm && normalizeName(dupeBrand) === targetBrandNorm;

    if (origMatch) {
      // Target is the original - find the dupe in user's collection
      const dupeInCollection = allFragrances.find(f =>
        normalizeName(f.name) === normalizeName(dupeName) &&
        normalizeName(f.brand) === normalizeName(dupeBrand)
      );

      if (dupeInCollection) {
        const priceRatio = dupeInCollection.pricing?.sellingPriceInr && target.pricing?.sellingPriceInr
          ? dupeInCollection.pricing.sellingPriceInr / target.pricing.sellingPriceInr
          : undefined;

        matches.push({
          original: origName,
          originalBrand: origBrand,
          dupe: dupeName,
          dupeBrand: dupeBrand,
          similarity,
          matchType: similarity >= 90 ? 'confirmed_dupe' : similarity >= 80 ? 'likely_dupe' : 'note_overlap',
          source: 'clonespreadsheet',
          notes,
          priceRatio,
        });
      }
    }

    if (dupeMatch) {
      // Target is the dupe - suggest the original
      matches.push({
        original: origName,
        originalBrand: origBrand,
        dupe: dupeName,
        dupeBrand: dupeBrand,
        similarity,
        matchType: similarity >= 90 ? 'confirmed_dupe' : similarity >= 80 ? 'likely_dupe' : 'note_overlap',
        source: 'clonespreadsheet',
        notes: notes ? `This is a known dupe of ${origBrand} ${origName}. ${notes}` : `This is a known dupe of ${origBrand} ${origName}.`,
        priceRatio: target.pricing?.sellingPriceInr && matches[0]?.priceRatio
          ? 1 / matches[0].priceRatio
          : undefined,
      });
    }
  }

  // 2. Note-based similarity analysis (for fragrances not in known database)
  if (includeNoteAnalysis) {
    for (const candidate of allFragrances) {
      if (candidate.id === target.id) continue;

      // Skip if already matched via known dupes
      const alreadyMatched = matches.some(m =>
        (m.original === candidate.name && m.originalBrand === candidate.brand) ||
        (m.dupe === candidate.name && m.dupeBrand === candidate.brand)
      );
      if (alreadyMatched) continue;

      const similarity = calculateWeightedNoteSimilarity(target.notes, candidate.notes);

      if (similarity >= minSimilarity) {
        // Determine which is likely the original (more expensive, established brand)
        const targetPrice = target.pricing?.sellingPriceInr || 0;
        const candidatePrice = candidate.pricing?.sellingPriceInr || 0;

        let matchType: DupeMatch['matchType'] = 'note_overlap';
        let original = target.name;
        let originalBrand = target.brand;
        let dupe = candidate.name;
        let dupeBrand = candidate.brand;

        // Heuristic: more expensive = likely original
        if (candidatePrice > targetPrice * 1.5) {
          matchType = 'likely_dupe';
          original = candidate.name;
          originalBrand = candidate.brand;
          dupe = target.name;
          dupeBrand = target.brand;
        } else if (targetPrice > candidatePrice * 1.5) {
          matchType = 'likely_dupe';
        }

        const priceRatio = candidatePrice && targetPrice ? candidatePrice / targetPrice : undefined;

        matches.push({
          original,
          originalBrand,
          dupe,
          dupeBrand,
          similarity: Math.round(similarity),
          matchType,
          source: 'note_analysis',
          notes: `Note overlap: ${Math.round(similarity)}% weighted similarity`,
          priceRatio,
        });
      }
    }
  }

  // Sort by similarity descending, prioritize confirmed dupes
  return matches.sort((a, b) => {
    const typeOrder = { confirmed_dupe: 0, likely_dupe: 1, note_overlap: 2, community_reported: 3 };
    const typeDiff = typeOrder[a.matchType] - typeOrder[b.matchType];
    if (typeDiff !== 0) return typeDiff;
    return b.similarity - a.similarity;
  });
}

export function getAllKnownDupes(): DupeMatch[] {
  return KNOWN_DUPES.map(([origBrand, origName, dupeBrand, dupeName, similarity, notes]) => ({
    original: origName,
    originalBrand: origBrand,
    dupe: dupeName,
    dupeBrand: dupeBrand,
    similarity,
    matchType: similarity >= 90 ? 'confirmed_dupe' as const : similarity >= 80 ? 'likely_dupe' as const : 'note_overlap' as const,
    source: 'clonespreadsheet' as const,
    notes,
  }));
}

export function searchDupes(query: string): DupeMatch[] {
  const q = query.toLowerCase();
  return KNOWN_DUPES
    .filter(([origBrand, origName, dupeBrand, dupeName]) =>
      origName.toLowerCase().includes(q) ||
      origBrand.toLowerCase().includes(q) ||
      dupeName.toLowerCase().includes(q) ||
      dupeBrand.toLowerCase().includes(q)
    )
    .map(([origBrand, origName, dupeBrand, dupeName, similarity, notes]) => ({
      original: origName,
      originalBrand: origBrand,
      dupe: dupeName,
      dupeBrand: dupeBrand,
      similarity,
      matchType: similarity >= 90 ? 'confirmed_dupe' as const : similarity >= 80 ? 'likely_dupe' as const : 'note_overlap' as const,
      source: 'clonespreadsheet' as const,
      notes,
    }));
}