/**
 * Seasonal Wardrobe Planner - "What to wear today" based on weather, occasion, collection
 */

export type Season = 'spring' | 'summer' | 'autumnMonsoon' | 'winter';
export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';
export type Occasion = 'work' | 'date' | 'casual' | 'formal' | 'gym' | 'outdoor' | 'indoor' | 'party' | 'wedding' | 'interview';

export interface WeatherContext {
  temperature: number; // Celsius
  humidity: number; // 0-100
  condition: 'sunny' | 'cloudy' | 'rainy' | 'humid' | 'cold' | 'hot';
  season: Season;
}

export interface WardrobeRecommendation {
  fragranceId: string;
  name: string;
  brand: string;
  score: number; // 0-100
  reasons: string[];
  confidence: 'high' | 'medium' | 'low';
  seasonMatch: 'ideal' | 'suitable' | 'okay' | 'avoid';
  occasionMatch: 'perfect' | 'good' | 'okay' | 'avoid';
  weatherMatch: 'perfect' | 'good' | 'okay' | 'avoid';
  projection: 'intimate' | 'moderate' | 'strong' | 'beast';
  longevity: 'poor' | 'moderate' | 'good' | 'excellent';
}

export interface UserPreferences {
  preferredProjection?: 'intimate' | 'moderate' | 'strong' | 'any';
  preferredLongevity?: 'moderate' | 'good' | 'excellent' | 'any';
  avoidNotes: string[];
  favoriteNotes: string[];
  maxPriceInr?: number;
}

// Indian season mapping
const SEASON_MONTHS: Record<Season, number[]> = {
  spring: [2, 3], // Feb-Mar
  summer: [4, 5, 6], // Apr-Jun
  autumnMonsoon: [7, 8, 9, 10], // Jul-Oct (monsoon + autumn)
  winter: [11, 12, 1], // Nov-Jan
};

export function getCurrentSeason(date = new Date()): Season {
  const month = date.getMonth() + 1;
  for (const [season, months] of Object.entries(SEASON_MONTHS)) {
    if (months.includes(month)) return season as Season;
  }
  return 'winter';
}

export function getCurrentTimeOfDay(date = new Date()): TimeOfDay {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

// Weather-based season adjustment for Indian climate
export function adjustSeasonForWeather(season: Season, weather: WeatherContext): Season {
  // In Indian context, adjust based on actual conditions
  if (weather.condition === 'hot' && weather.temperature > 35) return 'summer';
  if (weather.condition === 'cold' && weather.temperature < 15) return 'winter';
  if (weather.condition === 'rainy' || weather.condition === 'humid') return 'autumnMonsoon';
  if (weather.condition === 'sunny' && weather.temperature > 28) return 'summer';
  return season;
}

// Score fragrance for current context
export function scoreFragranceForContext(
  fragrance: any, // FragranceEntry
  context: {
    season: Season;
    timeOfDay: TimeOfDay;
    occasion: Occasion;
    weather?: WeatherContext;
    preferences?: UserPreferences;
  }
): WardrobeRecommendation {
  let score = 50; // Base score
  const reasons: string[] = [];

  // Season scoring
  const seasonRating = fragrance.seasons?.[context.season] || 'unrated';
  let seasonMatch: WardrobeRecommendation['seasonMatch'] = 'okay';
  switch (seasonRating) {
    case 'ideal':
      score += 25;
      seasonMatch = 'ideal';
      reasons.push(`Perfect for ${context.season}`);
      break;
    case 'suitable':
      score += 15;
      seasonMatch = 'suitable';
      reasons.push(`Good for ${context.season}`);
      break;
    case 'okay':
      score += 5;
      seasonMatch = 'okay';
      break;
    case 'avoid':
      score -= 15;
      seasonMatch = 'avoid';
      reasons.push(`Not ideal for ${context.season}`);
      break;
  }

  // Weather adjustments
  if (context.weather) {
    const weatherMatch = scoreWeatherMatch(fragrance, context.weather);
    score += weatherMatch.scoreDelta;
    if (weatherMatch.reason) reasons.push(weatherMatch.reason);
  }

  // Time of day
  const todScore = scoreTimeOfDay(fragrance, context.timeOfDay);
  score += todScore.delta;
  if (todScore.reason) reasons.push(todScore.reason);

  // Occasion
  const occasionScore = scoreOccasion(fragrance, context.occasion);
  score += occasionScore.delta;
  if (occasionScore.reason) reasons.push(occasionScore.reason);
  const occasionMatch = occasionScore.match;

  // User preferences
  if (context.preferences) {
    const prefScore = scorePreferences(fragrance, context.preferences);
    score += prefScore.delta;
    if (prefScore.reasons.length) reasons.push(...prefScore.reasons);
  }

  // Personal rating boost
  if (fragrance.review?.personalRating !== null) {
    score += fragrance.review.personalRating * 1.5; // Up to 15 points
    reasons.push(`Your rating: ${fragrance.review.personalRating}/10`);
  }

  // Collection status boost
  if (fragrance.collectionStatus === 'full') score += 5;
  else if (fragrance.collectionStatus === 'decant') score += 3;
  else if (fragrance.collectionStatus === 'sampled') score += 1;

  // Clamp score
  score = Math.max(0, Math.min(100, Math.round(score)));

  // Confidence based on data completeness
  let confidence: WardrobeRecommendation['confidence'] = 'medium';
  const dataPoints = [
    seasonRating !== 'unrated',
    fragrance.occasions?.length > 0,
    fragrance.bestTimeOfDay?.length > 0,
    fragrance.review?.personalRating !== null,
    context.weather,
  ].filter(Boolean).length;

  if (dataPoints >= 4) confidence = 'high';
  else if (dataPoints <= 2) confidence = 'low';

  return {
    fragranceId: fragrance.id,
    name: fragrance.name,
    brand: fragrance.brand,
    score,
    reasons: reasons.slice(0, 4), // Limit reasons
    confidence,
    seasonMatch,
    occasionMatch,
    weatherMatch: context.weather ? 'good' : 'okay', // Simplified
    projection: fragrance.review?.projection || 'moderate',
    longevity: fragrance.review?.longevity || 'moderate',
  };
}

function scoreWeatherMatch(fragrance: any, weather: WeatherContext): { scoreDelta: number; reason?: string } {
  let delta = 0;
  let reason: string | undefined;

  const category = fragrance.category?.toLowerCase() || '';
  const notes = [...(fragrance.notes?.top || []), ...(fragrance.notes?.heart || []), ...(fragrance.notes?.base || [])]
    .map(n => n.toLowerCase());

  const freshNotes = ['bergamot', 'lemon', 'lime', 'orange', 'grapefruit', 'mint', 'eucalyptus', 'marine', 'aquatic', 'ozone', 'green apple', 'pear'];
  const warmNotes = ['vanilla', 'amber', 'tonka', 'benzoin', 'cinnamon', 'cardamom', 'clove', 'nutmeg', 'tobacco', 'leather', 'oud', 'sandalwood', 'patchouli'];
  const floralNotes = ['jasmine', 'rose', 'orange blossom', 'neroli', 'ylang', 'tuberose', 'gardenia', 'magnolia'];

  const hasFresh = notes.some(n => freshNotes.some(fn => n.includes(fn)));
  const hasWarm = notes.some(n => warmNotes.some(wn => n.includes(wn)));
  const hasFloral = notes.some(n => floralNotes.some(fn => n.includes(fn)));

  if (weather.condition === 'hot' || weather.temperature > 32) {
    if (hasFresh && !hasWarm) { delta += 10; reason = 'Fresh notes perform well in heat'; }
    else if (hasWarm && !hasFresh) { delta -= 10; reason = 'Heavy warm notes may be cloying in heat'; }
  }

  if (weather.condition === 'cold' || weather.temperature < 18) {
    if (hasWarm) { delta += 10; reason = 'Warm notes bloom beautifully in cold'; }
    else if (hasFresh && !hasWarm) { delta -= 5; reason = 'Light fresh notes may not project in cold'; }
  }

  if (weather.condition === 'rainy' || weather.condition === 'humid' || weather.humidity > 80) {
    if (hasWarm || hasFloral) { delta += 5; reason = 'Rich notes cut through humidity'; }
    else { delta -= 5; reason = 'Light scents get lost in humidity'; }
  }

  return { scoreDelta: delta, reason };
}

function scoreTimeOfDay(fragrance: any, timeOfDay: TimeOfDay): { delta: number; reason?: string } {
  const bestTimes = fragrance.bestTimeOfDay || [];
  const notes = [...(fragrance.notes?.top || []), ...(fragrance.notes?.heart || []), ...(fragrance.notes?.base || [])]
    .map(n => n.toLowerCase());

  const nightNotes = ['vanilla', 'amber', 'tonka', 'musk', 'oud', 'patchouli', 'sandalwood', 'tobacco', 'leather', 'benzoin', 'cinnamon', 'cardamom'];
  const dayNotes = ['bergamot', 'lemon', 'lime', 'orange', 'grapefruit', 'mint', 'marine', 'aquatic', 'green', 'apple', 'pear', 'neroli', 'petitgrain'];

  const hasNight = notes.some(n => nightNotes.some(nn => n.includes(nn)));
  const hasDay = notes.some(n => dayNotes.some(dn => n.includes(dn)));

  let delta = 0;
  let reason: string | undefined;

  if (bestTimes.includes(timeOfDay)) {
    delta += 10;
    reason = `You marked this as great for ${timeOfDay}`;
  }

  if (timeOfDay === 'evening' || timeOfDay === 'night') {
    if (hasNight) { delta += 8; reason = 'Rich notes shine at night'; }
  }

  if (timeOfDay === 'morning' || timeOfDay === 'afternoon') {
    if (hasDay && !hasNight) { delta += 8; reason = 'Fresh notes perfect for daytime'; }
  }

  return { delta, reason };
}

function scoreOccasion(fragrance: any, occasion: Occasion): { delta: number; match: WardrobeRecommendation['occasionMatch']; reason?: string } {
  const occasions = fragrance.occasions || [];
  let delta = 0;
  let match: WardrobeRecommendation['occasionMatch'] = 'okay';
  let reason: string | undefined;

  const occasionKeywords: Record<Occasion, string[]> = {
    work: ['office', 'professional', 'work', 'business', 'clean', 'fresh'],
    date: ['date', 'romantic', 'evening', 'intimate', 'sexy', 'alluring'],
    casual: ['casual', 'everyday', 'daily', 'versatile', 'easy'],
    formal: ['formal', 'black tie', 'event', 'ceremony', 'sophisticated', 'elegant'],
    gym: ['gym', 'workout', 'sport', 'fresh', 'clean', 'energetic'],
    outdoor: ['outdoor', 'hiking', 'nature', 'fresh', 'green', 'citrus'],
    indoor: ['indoor', 'home', 'cozy', 'warm', 'comfort'],
    party: ['party', 'club', 'nightlife', 'bold', 'projecting', 'beast mode'],
    wedding: ['wedding', 'ceremony', 'special', 'memorable', 'elegant'],
    interview: ['interview', 'professional', 'clean', 'subtle', 'office'],
  };

  const keywords = occasionKeywords[occasion] || [];
  const hasKeyword = keywords.some(k => occasions.some(o => o.toLowerCase().includes(k)));

  if (hasKeyword) {
    delta += 15;
    match = 'perfect';
    reason = `Marked as great for ${occasion}`;
  } else if (occasions.length > 0) {
    // Check for partial match
    const partialMatch = occasions.some(o =>
      keywords.some(k => o.toLowerCase().includes(k) || k.includes(o.toLowerCase()))
    );
    if (partialMatch) {
      delta += 8;
      match = 'good';
      reason = `Suitable for ${occasion}`;
    } else {
      match = 'okay';
    }
  } else {
    // Infer from category/notes
    const category = fragrance.category?.toLowerCase() || '';
    if (occasion === 'work' && (category.includes('fresh') || category.includes('aromatic') || category.includes('citrus'))) {
      delta += 5; match = 'good'; reason = 'Fresh style suits workplace';
    } else if (occasion === 'date' && (category.includes('amber') || category.includes('woody') || category.includes('oriental'))) {
      delta += 5; match = 'good'; reason = 'Warm style suits dates';
    } else if (occasion === 'party' && (category.includes('sweet') || category.includes('gourmand') || fragrance.review?.projection === 'beast')) {
      delta += 5; match = 'good'; reason = 'Strong projection for parties';
    }
  }

  return { delta, match, reason };
}

function scorePreferences(fragrance: any, prefs: UserPreferences): { delta: number; reasons: string[] } {
  let delta = 0;
  const reasons: string[] = [];
  const notes = [...(fragrance.notes?.top || []), ...(fragrance.notes?.heart || []), ...(fragrance.notes?.base || [])]
    .map(n => n.toLowerCase());

  // Projection preference
  if (prefs.preferredProjection && prefs.preferredProjection !== 'any' && fragrance.review?.projection) {
    const projOrder = { intimate: 0, moderate: 1, strong: 2, beast: 3 };
    const userPref = projOrder[prefs.preferredProjection];
    const fragProj = projOrder[fragrance.review.projection as keyof typeof projOrder] || 1;
    const diff = Math.abs(userPref - fragProj);
    if (diff === 0) { delta += 10; reasons.push('Matches your projection preference'); }
    else if (diff === 1) { delta += 5; }
    else { delta -= 5; }
  }

  // Longevity preference
  if (prefs.preferredLongevity && prefs.preferredLongevity !== 'any' && fragrance.review?.longevity) {
    const longOrder = { poor: 0, moderate: 1, good: 2, excellent: 3 };
    const userPref = longOrder[prefs.preferredLongevity];
    const fragLong = longOrder[fragrance.review.longevity as keyof typeof longOrder] || 1;
    if (fragLong >= userPref) { delta += 10; reasons.push('Meets your longevity needs'); }
    else { delta -= 5; }
  }

  // Avoid notes
  for (const avoidNote of prefs.avoidNotes) {
    if (notes.some(n => n.includes(avoidNote.toLowerCase()))) {
      delta -= 15;
      reasons.push(`Contains ${avoidNote} (your avoid list)`);
    }
  }

  // Favorite notes
  for (const favNote of prefs.favoriteNotes) {
    if (notes.some(n => n.includes(favNote.toLowerCase()))) {
      delta += 8;
      reasons.push(`Contains your favorite: ${favNote}`);
    }
  }

  // Price limit
  if (prefs.maxPriceInr && fragrance.pricing?.sellingPriceInr) {
    if (fragrance.pricing.sellingPriceInr > prefs.maxPriceInr) {
      delta -= 20;
      reasons.push(`Above your ₹${prefs.maxPriceInr.toLocaleString()} budget`);
    }
  }

  return { delta, reasons };
}

// Get top recommendations for current context
export function getWardrobeRecommendations(
  fragrances: any[], // FragranceEntry[]
  context: {
    season: Season;
    timeOfDay: TimeOfDay;
    occasion: Occasion;
    weather?: WeatherContext;
    preferences?: UserPreferences;
  },
  limit = 5
): WardrobeRecommendation[] {
  return fragrances
    .filter(f => f.collectionStatus !== 'wishlist') // Only owned fragrances
    .map(f => scoreFragranceForContext(f, context))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Generate "What to wear today" summary
export function generateDailyRecommendation(
  fragrances: any[],
  weather?: WeatherContext,
  preferences?: UserPreferences
): {
  primary: WardrobeRecommendation | null;
  alternatives: WardrobeRecommendation[];
  summary: string;
  weatherNote?: string;
} {
  const season = weather ? adjustSeasonForWeather(getCurrentSeason(), weather) : getCurrentSeason();
  const timeOfDay = getCurrentTimeOfDay();
  const occasion = inferOccasionFromTime(timeOfDay);

  const recommendations = getWardrobeRecommendations(fragrances, {
    season,
    timeOfDay,
    occasion,
    weather,
    preferences,
  }, 3);

  const primary = recommendations[0] || null;
  const alternatives = recommendations.slice(1);

  let summary = '';
  if (primary) {
    summary = `For ${season} ${timeOfDay} (${occasion}), **${primary.brand} ${primary.name}** is your best match (${primary.score}/100). ${primary.reasons.join('. ')}.`;
  } else {
    summary = 'Add fragrances to your collection to get personalized recommendations.';
  }

  let weatherNote: string | undefined;
  if (weather) {
    if (weather.condition === 'hot') weatherNote = `It's ${weather.temperature}°C — favor fresh, light scents.`;
    else if (weather.condition === 'cold') weatherNote = `It's ${weather.temperature}°C — rich, warm scents will bloom beautifully.`;
    else if (weather.condition === 'rainy') weatherNote = `Rainy/humid — choose stronger projection to cut through moisture.`;
  }

  return { primary, alternatives, summary, weatherNote };
}

function inferOccasionFromTime(timeOfDay: TimeOfDay): Occasion {
  switch (timeOfDay) {
    case 'morning': return 'work';
    case 'afternoon': return 'casual';
    case 'evening': return 'date';
    case 'night': return 'party';
  }
}