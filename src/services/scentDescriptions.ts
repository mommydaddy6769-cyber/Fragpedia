/**
 * AI Scent Description Generator
 * Generates poetic, evocative fragrance descriptions from note pyramids
 */

export interface ScentDescriptionOptions {
  style: 'poetic' | 'technical' | 'marketing' | 'journal' | 'storytelling';
  length: 'short' | 'medium' | 'long';
  perspective: 'first_person' | 'second_person' | 'third_person';
  focus?: 'opening' | 'heart' | 'drydown' | 'full_journey' | 'versatility' | 'emotion';
  audience?: 'enthusiast' | 'beginner' | 'gift_buyer' | 'self';
  language?: 'en' | 'hi' | 'hinglish';
}

export interface ScentDescriptionResult {
  description: string;
  style: ScentDescriptionOptions['style'];
  wordCount: number;
  keyPhrases: string[];
  mood: string[];
  occasions: string[];
}

const STYLE_PROMPTS: Record<ScentDescriptionOptions['style'], string> = {
  poetic: `Write a lyrical, evocative fragrance description that reads like poetry. Use metaphor, sensory imagery, and emotional resonance. Focus on how the scent FEELS, not just what it smells like. Use rich vocabulary, alliteration, and rhythm.`,

  technical: `Write a precise, analytical fragrance breakdown. Describe the olfactory pyramid structure, note interactions, projection mechanics, and longevity characteristics. Use perfumery terminology (sillage, diffusion, tenacity, accords). Be objective and detailed.`,

  marketing: `Write a compelling product description that sells the fragrance. Highlight unique selling points, emotional benefits, occasion suitability, and brand heritage. Use persuasive copy techniques: hook, desire, social proof, call to action.`,

  journal: `Write a personal fragrance journal entry. First-person, intimate, reflective. Describe the experience of wearing it: where you wore it, how it made you feel, memories it triggered, how it evolved on your skin. Authentic and vulnerable.`,

  storytelling: `Write a mini narrative where the fragrance is a character or setting. Create a scene, a moment, a story that the scent tells. Use "You walk into..." or "It begins with..." framing. Cinematic and immersive.`,
};

const LENGTH_GUIDES: Record<ScentDescriptionOptions['length'], string> = {
  short: '2-3 sentences (30-50 words). Punchy, essential only.',
  medium: '1-2 paragraphs (80-150 words). Balanced detail.',
  long: '3-4 paragraphs (200-350 words). Rich, layered, comprehensive.',
};

const FOCUS_GUIDES: Record<NonNullable<ScentDescriptionOptions['focus']>, string> = {
  opening: 'Focus intensely on the first 15-30 minutes: the initial burst, the first impression, the top note dance.',
  heart: 'Focus on the core identity (30 min - 4 hours): the main accord, the theme, the personality.',
  drydown: 'Focus on the final hours: the skin scent, the lingering base, the memory it leaves.',
  full_journey: 'Trace the complete evolution from first spray to final whisper. Show the arc.',
  versatility: 'Describe how it performs across seasons, occasions, settings. When/where it shines.',
  emotion: 'Focus on the feeling: nostalgia, confidence, comfort, allure, mystery, joy.',
};

const AUDIENCE_GUIDES: Record<NonNullable<ScentDescriptionOptions['audience']>, string> = {
  enthusiast: 'Assume deep fragrance knowledge. Use house history, perfumer names, batch variations, reformulation context.',
  beginner: 'Explain terms. Avoid jargon. Focus on relatable comparisons (\"like walking through a citrus grove\").',
  gift_buyer: 'Focus on recipient appeal, presentation, versatility, crowd-pleasing factor, safety.',
  self: 'Personal, introspective. How it fits YOUR wardrobe, YOUR moods, YOUR memories.',
};

export async function generateScentDescription(
  fragrance: any, // FragranceEntry
  options: Partial<ScentDescriptionOptions> = {},
  aiProvider?: any // MultiProviderAI instance
): Promise<ScentDescriptionResult> {
  const opts: ScentDescriptionOptions = {
    style: options.style || 'poetic',
    length: options.length || 'medium',
    perspective: options.perspective || 'second_person',
    focus: options.focus || 'full_journey',
    audience: options.audience || 'enthusiast',
    language: options.language || 'en',
  };

  const notesText = formatNotesForPrompt(fragrance.notes);
  const prompt = buildPrompt(fragrance, notesText, opts);

  let description = '';

  if (aiProvider) {
    try {
      const response = await aiProvider.generateContent({
        contents: prompt,
        config: {
          temperature: getTemperatureForStyle(opts.style),
          maxTokens: getMaxTokensForLength(opts.length),
          responseMimeType: 'text/plain',
        },
      });
      description = response.text || '';
    } catch (error) {
      console.warn('AI generation failed, using template:', error);
      description = generateTemplateDescription(fragrance, opts);
    }
  } else {
    description = generateTemplateDescription(fragrance, opts);
  }

  // Post-process
  description = cleanDescription(description);

  return {
    description,
    style: opts.style,
    wordCount: description.split(/\s+/).length,
    keyPhrases: extractKeyPhrases(description),
    mood: detectMood(description, fragrance),
    occasions: suggestOccasions(fragrance),
  };
}

function formatNotesForPrompt(notes: { top: string[]; heart: string[]; base: string[] }): string {
  return `
Top Notes: ${notes.top.join(', ') || 'Not specified'}
Heart Notes: ${notes.heart.join(', ') || 'Not specified'}
Base Notes: ${notes.base.join(', ') || 'Not specified'}
`.trim();
}

function buildPrompt(fragrance: any, notesText: string, opts: ScentDescriptionOptions): string {
  const brand = fragrance.brand;
  const name = fragrance.name;
  const concentration = fragrance.concentration || 'EDP';
  const category = fragrance.category || 'Unclassified';

  return `${STYLE_PROMPTS[opts.style]}

${LENGTH_GUIDES[opts.length]}

${FOCUS_GUIDES[opts.focus]}

${AUDIENCE_GUIDES[opts.audience]}

Perspective: ${opts.perspective === 'first_person' ? 'First person ("I smell...")' : opts.perspective === 'second_person' ? 'Second person ("You smell...")' : 'Third person ("It opens with...")'}

Language: ${opts.language === 'hinglish' ? 'Mix of Hindi and English (Hinglish), casual and expressive' : opts.language === 'hi' ? 'Hindi (Devanagari script)' : 'English'}

---

Fragrance: ${brand} ${name} (${concentration})
Category: ${category}

${notesText}

${fragrance.seasons ? `Seasons: ${Object.entries(fragrance.seasons).filter(([,v]) => v !== 'unrated').map(([k,v]) => `${k}: ${v}`).join(', ')}` : ''}
${fragrance.occasions?.length ? `Occasions: ${fragrance.occasions.join(', ')}` : ''}
${fragrance.bestTimeOfDay?.length ? `Best Time: ${fragrance.bestTimeOfDay.join(', ')}` : ''}

---

Write the description now. No preamble, no meta-commentary. Just the description.`;
}

function getTemperatureForStyle(style: ScentDescriptionOptions['style']): number {
  switch (style) {
    case 'poetic': return 0.8;
    case 'storytelling': return 0.7;
    case 'journal': return 0.7;
    case 'marketing': return 0.6;
    case 'technical': return 0.3;
    default: return 0.5;
  }
}

function getMaxTokensForLength(length: ScentDescriptionOptions['length']): number {
  switch (length) {
    case 'short': return 150;
    case 'medium': return 400;
    case 'long': return 800;
    default: return 400;
  }
}

function generateTemplateDescription(fragrance: any, opts: ScentDescriptionOptions): string {
  const { brand, name, notes, category, concentration } = fragrance;
  const top = notes.top.slice(0, 3).join(', ') || 'bright opening notes';
  const heart = notes.heart.slice(0, 3).join(', ') || 'a floral heart';
  const base = notes.base.slice(0, 3).join(', ') || 'a warm woody base';

  const templates: Record<ScentDescriptionOptions['style'], string> = {
    poetic: `${name} by ${brand} unfurls like a whispered secret. It opens with ${top} — a burst of light that dances on skin. The heart reveals ${heart}, blooming with quiet confidence. In the drydown, ${base} lingers like a half-remembered promise. A ${category.toLowerCase()} that doesn't announce itself; it invites you closer.`,

    technical: `${brand} ${name} (${concentration}) is a ${category.toLowerCase()} composition structured around a ${heart} core. The opening volley of ${top} provides immediate diffusion (projection: moderate-strong, 1-2 hours). The heart accord of ${heart} demonstrates good tenacity (4-6 hours). The drydown of ${base} offers exceptional longevity (8+ hours) with intimate sillage. Note transitions are smooth with minimal linear development.`,

    marketing: `Discover ${name} by ${brand} — the ${category.toLowerCase()} that redefines modern elegance. Sparkling ${top} captivates from the first spray, while a heart of ${heart} adds depth and allure. The signature drydown of ${base} ensures you leave an unforgettable impression. Perfect for ${fragrance.occasions?.join(', ') || 'day to night'}. Your new signature scent awaits.`,

    journal: `I wore ${name} today for the first time in weeks. That opening hit of ${top} took me right back to — ${heart} settled in by lunch, close to the skin but persistent. By evening, just ${base} remained, warm and familiar. It's the kind of scent that doesn't demand attention but makes you feel put together. Definitely keeping this in rotation.`,

    storytelling: `You step into a room and the air shifts. First, ${top} — bright, immediate, impossible to ignore. As minutes pass, the story deepens: ${heart} emerges, rich and textured, the heart of the narrative. Hours later, when the party's over and the lights are low, only ${base} remains on your collar — the epilogue, soft and enduring. ${name} by ${brand}: a complete story in a bottle.`,
  };

  return templates[opts.style] || templates.poetic;
}

function cleanDescription(text: string): string {
  return text
    .replace(/^[:\-\s]+/, '')
    .replace(/["""]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractKeyPhrases(text: string): string[] {
  // Extract evocative phrases (simplified)
  const phrases = text.match(/[^.!?]+[.!?]/g) || [];
  return phrases
    .map(p => p.trim())
    .filter(p => p.length > 20 && p.length < 100)
    .slice(0, 5);
}

function detectMood(text: string, fragrance: any): string[] {
  const moods: string[] = [];
  const lower = text.toLowerCase();
  const notes = [...fragrance.notes.top, ...fragrance.notes.heart, ...fragrance.notes.base].join(' ').toLowerCase();

  const moodKeywords = {
    romantic: ['romantic', 'intimate', 'sensual', 'alluring', 'seductive', 'rose', 'jasmine', 'vanilla'],
    fresh: ['fresh', 'clean', 'crisp', 'bright', 'uplifting', 'energizing', 'citrus', 'bergamot', 'lemon', 'marine'],
    warm: ['warm', 'cozy', 'comforting', 'embrace', 'amber', 'vanilla', 'tonka', 'benzoin'],
    mysterious: ['mysterious', 'enigmatic', 'dark', 'shadow', 'oud', 'incense', 'smoke', 'leather'],
    confident: ['confident', 'bold', 'powerful', 'commanding', 'presence', 'projection', 'beast'],
    nostalgic: ['nostalgic', 'memory', 'reminds', 'childhood', 'past', 'vintage', 'classic'],
    elegant: ['elegant', 'sophisticated', 'refined', 'polished', 'luxury', 'premium'],
    playful: ['playful', 'fun', 'joyful', 'cheerful', 'sweet', 'fruity', 'gourmand'],
  };

  for (const [mood, keywords] of Object.entries(moodKeywords)) {
    if (keywords.some(k => lower.includes(k) || notes.includes(k))) {
      moods.push(mood);
    }
  }

  return moods.slice(0, 4);
}

function suggestOccasions(fragrance: any): string[] {
  const occasions = fragrance.occasions || [];
  const category = fragrance.category?.toLowerCase() || '';
  const projection = fragrance.review?.projection || 'moderate';

  const suggested = new Set<string>(occasions);

  if (category.includes('fresh') || category.includes('citrus') || category.includes('aromatic')) {
    suggested.add('work');
    suggested.add('gym');
    suggested.add('daytime');
  }
  if (category.includes('amber') || category.includes('woody') || category.includes('oriental') || category.includes('gourmand')) {
    suggested.add('date');
    suggested.add('evening');
    suggested.add('winter');
  }
  if (category.includes('floral')) {
    suggested.add('wedding');
    suggested.add('spring');
    suggested.add('daytime');
  }
  if (projection === 'beast' || projection === 'strong') {
    suggested.add('party');
    suggested.add('night out');
    suggested.add('club');
  }
  if (projection === 'intimate') {
    suggested.add('close encounters');
    suggested.add('office');
    suggested.add('intimate dinner');
  }

  return Array.from(suggested).slice(0, 6);
}

// Quick description for UI preview
export function generateQuickDescription(fragrance: any): string {
  const { brand, name, notes, category } = fragrance;
  const top = notes.top.slice(0, 2).join(' & ') || 'bright notes';
  const heart = notes.heart.slice(0, 2).join(' & ') || 'a floral heart';
  const base = notes.base.slice(0, 2).join(' & ') || 'warm woods';

  return `${name} opens with ${top}, blooms into ${heart}, and settles into ${base}. A ${category.toLowerCase()} that's ${fragrance.review?.projection || 'moderately projecting'} with ${fragrance.review?.longevity || 'decent'} longevity.`;
}

// Generate multiple style variants for comparison
export async function generateDescriptionVariants(
  fragrance: any,
  aiProvider?: any
): Promise<Record<ScentDescriptionOptions['style'], ScentDescriptionResult>> {
  const styles: ScentDescriptionOptions['style'][] = ['poetic', 'technical', 'marketing', 'journal', 'storytelling'];
  const results: Record<string, ScentDescriptionResult> = {};

  for (const style of styles) {
    results[style] = await generateScentDescription(fragrance, { style, length: 'medium' }, aiProvider);
  }

  return results as Record<ScentDescriptionOptions['style'], ScentDescriptionResult>;
}