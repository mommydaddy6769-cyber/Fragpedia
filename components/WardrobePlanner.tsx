/**
 * Seasonal Wardrobe Planner - "What to wear today" based on weather, occasion, collection
 */

import React, { useMemo, useState, useEffect } from 'react';
import {
  Sun, Cloud, CloudRain, Droplets, Thermometer,
  Briefcase, Heart, Coffee, Calendar,
  Award, Zap, Timer, ChevronRight,
  RefreshCw, MapPin, Bell
} from 'lucide-react';
import { FragranceEntry } from '../types';
import {
  getWardrobeRecommendations,
  generateDailyRecommendation,
  getCurrentSeason,
  getCurrentTimeOfDay,
  Season,
  TimeOfDay,
  Occasion,
  WeatherContext,
  WardrobeRecommendation,
  UserPreferences,
} from '../src/services/wardrobePlanner';
import { formatInr } from '../src/utils/fragranceHelpers';
import { triggerHaptic } from '../src/utils/haptics';
import { BottleImage } from './BottleImage';

interface WardrobePlannerProps {
  fragrances: FragranceEntry[];
  onSelectFragrance: (f: FragranceEntry) => void;
  weather?: WeatherContext;
  userPreferences?: {
    preferredProjection?: 'intimate' | 'moderate' | 'strong' | 'any';
    preferredLongevity?: 'moderate' | 'good' | 'excellent' | 'any';
    avoidNotes?: string[];
    favoriteNotes?: string[];
    maxPriceInr?: number;
  };
}

const SEASON_ICONS: Record<Season, React.ReactNode> = {
  spring: <span className="text-green-400">🌸</span>,
  summer: <span className="text-yellow-400">☀️</span>,
  autumnMonsoon: <span className="text-orange-400">🍂</span>,
  winter: <span className="text-blue-300">❄️</span>,
};

const TIME_ICONS: Record<TimeOfDay, React.ReactNode> = {
  morning: <Sun className="w-5 h-5 text-yellow-400" />,
  afternoon: <Sun className="w-5 h-5 text-orange-400" />,
  evening: <span className="text-purple-400">🌅</span>,
  night: <span className="text-indigo-400">🌙</span>,
};

const OCCASION_LABELS: Record<Occasion, string> = {
  work: 'Work/Office',
  date: 'Date Night',
  casual: 'Casual/Daily',
  formal: 'Formal Event',
  gym: 'Gym/Sport',
  outdoor: 'Outdoor',
  indoor: 'Indoor/Cozy',
  party: 'Party/Club',
  wedding: 'Wedding',
  interview: 'Interview',
};

const OCCASION_ICONS: Record<Occasion, React.ReactNode> = {
  work: <Briefcase className="w-4 h-4" />,
  date: <Heart className="w-4 h-4" />,
  casual: <Coffee className="w-4 h-4" />,
  formal: <Calendar className="w-4 h-4" />,
  gym: <Zap className="w-4 h-4" />,
  outdoor: <MapPin className="w-4 h-4" />,
  indoor: <span className="text-lg">🏠</span>,
  party: <Award className="w-4 h-4" />,
  wedding: <Heart className="w-4 h-4" />,
  interview: <Briefcase className="w-4 h-4" />,
};

const CONFIDENCE_STYLES = {
  high: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/30', label: 'High Confidence' },
  medium: { bg: 'bg-gold-500/20', text: 'text-gold-400', border: 'border-gold-500/30', label: 'Medium Confidence' },
  low: { bg: 'bg-ash-500/20', text: 'text-ash-400', border: 'border-ash-500/30', label: 'Low Confidence' },
};

export const WardrobePlanner: React.FC<WardrobePlannerProps> = ({
  fragrances,
  onSelectFragrance,
  weather,
  userPreferences,
}) => {
  const [currentSeason, setCurrentSeason] = useState<Season>(getCurrentSeason());
  const [currentTime, setCurrentTime] = useState<TimeOfDay>(getCurrentTimeOfDay());
  const [selectedOccasion, setSelectedOccasion] = useState<Occasion>('casual');
  const [manualWeather, setManualWeather] = useState<WeatherContext | null>(weather || null);
  const [showPreferences, setShowPreferences] = useState(false);
  const [prefs, setPrefs] = useState<UserPreferences>({
    preferredProjection: 'any',
    preferredLongevity: 'any',
    avoidNotes: [],
    favoriteNotes: [],
    ...(userPreferences || {}),
  });
  const [lastRefresh, setLastRefresh] = useState(Date.now());

  // Update time every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(getCurrentTimeOfDay());
      setCurrentSeason(getCurrentSeason());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const ownedFragrances = useMemo(() =>
    fragrances.filter(f => f.collectionStatus !== 'wishlist'),
    [fragrances]
  );

  const recommendations = useMemo(() =>
    getWardrobeRecommendations(ownedFragrances, {
      season: currentSeason,
      timeOfDay: currentTime,
      occasion: selectedOccasion,
      weather: manualWeather,
      preferences: prefs,
    }, 5),
    [ownedFragrances, currentSeason, currentTime, selectedOccasion, manualWeather, prefs]
  );

  const dailyRec = useMemo(() =>
    generateDailyRecommendation(ownedFragrances, manualWeather, prefs),
    [ownedFragrances, manualWeather, prefs]
  );

  const handleRefresh = () => {
    triggerHaptic('tap');
    setLastRefresh(Date.now());
  };

  const effectiveWeather = manualWeather || weather;
  const adjustedSeason = effectiveWeather ?
    (effectiveWeather.condition === 'hot' ? 'summer' :
     effectiveWeather.condition === 'cold' ? 'winter' :
     effectiveWeather.condition === 'rainy' ? 'autumnMonsoon' : currentSeason)
    : currentSeason;

  return (
    <div className="animate-atelier-reveal space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-gold-500">Wardrobe Planner</p>
          <h2 className="font-serif text-2xl font-semibold text-ivory-100">
            What to Wear Today
          </h2>
          <p className="text-sm text-ash-400 mt-1">
            Personalized picks from your collection based on season, time, occasion & weather
          </p>
        </div>

        <button
          onClick={handleRefresh}
          className="tactile-press inline-flex items-center gap-2 px-4 py-2.5 bg-obsidian-850 border border-glass-border text-xs font-medium text-ivory-100 rounded-lg hover:bg-obsidian-700 hover:border-white/[0.16]"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Context Bar */}
      <div className="bg-obsidian-800 border border-glass-border rounded-xl p-4 space-y-4">
        {/* Season & Time */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg">
            {SEASON_ICONS[currentSeason]}
            <select
              value={currentSeason}
              onChange={e => { triggerHaptic('select'); setCurrentSeason(e.target.value as Season); }}
              className="bg-transparent border-none text-sm font-medium text-ivory-100 focus:outline-none"
            >
              <option value="spring">Spring</option>
              <option value="summer">Summer</option>
              <option value="autumnMonsoon">Autumn/Monsoon</option>
              <option value="winter">Winter</option>
            </select>
            {adjustedSeason !== currentSeason && (
              <span className="text-[10px] text-gold-500">(Adjusted: {adjustedSeason})</span>
            )}
          </div>

          <div className="flex items-center gap-2 px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg">
            {TIME_ICONS[currentTime]}
            <span className="text-sm font-medium text-ivory-100 capitalize">{currentTime}</span>
          </div>

          <div className="flex items-center gap-2 px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg">
            {OCCASION_ICONS[selectedOccasion]}
            <select
              value={selectedOccasion}
              onChange={e => { triggerHaptic('select'); setSelectedOccasion(e.target.value as Occasion); }}
              className="bg-transparent border-none text-sm font-medium text-ivory-100 focus:outline-none"
            >
              {Object.entries(OCCASION_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Weather */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-glass-border">
          {effectiveWeather ? (
            <>
              <div className="flex items-center gap-2 px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg">
                {effectiveWeather.condition === 'hot' && <Thermometer className="w-4 h-4 text-red-400" />}
                {effectiveWeather.condition === 'cold' && <Thermometer className="w-4 h-4 text-blue-400" />}
                {effectiveWeather.condition === 'rainy' && <CloudRain className="w-4 h-4 text-blue-400" />}
                {effectiveWeather.condition === 'humid' && <Droplets className="w-4 h-4 text-teal-400" />}
                {effectiveWeather.condition === 'sunny' && <Sun className="w-4 h-4 text-yellow-400" />}
                {effectiveWeather.condition === 'cloudy' && <Cloud className="w-4 h-4 text-ash-400" />}
                <span className="text-sm font-medium text-ivory-100 capitalize">{effectiveWeather.condition}</span>
                <span className="text-[11px] text-ash-400">{effectiveWeather.temperature}°C · {effectiveWeather.humidity}% humidity</span>
              </div>
              <button
                onClick={() => setManualWeather(null)}
                className="tactile-press text-xs text-ash-400 hover:text-gold-500"
              >
                Use Auto-Detected Weather
              </button>
            </>
          ) : (
            <button
              onClick={() => setManualWeather({
                temperature: 25, humidity: 60, condition: 'sunny', season: currentSeason
              })}
              className="tactile-press inline-flex items-center gap-2 px-4 py-2 bg-obsidian-850 border border-glass-border text-sm text-ivory-100 rounded-lg hover:bg-obsidian-700"
            >
              <Cloud className="w-4 h-4" />
              Add Weather Context
            </button>
          )}
        </div>

        {/* Preferences Toggle */}
        <button
          onClick={() => setShowPreferences(!showPreferences)}
          className="tactile-press inline-flex items-center gap-2 px-3 py-2 bg-obsidian-850 border border-glass-border text-xs text-ivory-100 rounded-lg hover:bg-obsidian-700"
        >
          <Bell className="w-4 h-4" />
          {showPreferences ? 'Hide' : 'Show'} Preferences
        </button>
      </div>

      {/* Preferences Panel */}
      {showPreferences && (
        <div className="bg-obsidian-800 border border-glass-border rounded-xl p-4 space-y-4 animate-slide-up">
          <h3 className="font-serif text-lg font-semibold text-ivory-100">Your Scent Preferences</h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-ash-400 mb-1">Projection</label>
              <select
                value={prefs.preferredProjection || 'any'}
                onChange={e => setPrefs(p => ({ ...p, preferredProjection: e.target.value as any }))}
                className="w-full px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 focus-luxury"
              >
                <option value="any">Any</option>
                <option value="intimate">Intimate</option>
                <option value="moderate">Moderate</option>
                <option value="strong">Strong</option>
                <option value="beast">Beast Mode</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-ash-400 mb-1">Longevity</label>
              <select
                value={prefs.preferredLongevity || 'any'}
                onChange={e => setPrefs(p => ({ ...p, preferredLongevity: e.target.value as any }))}
                className="w-full px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 focus-luxury"
              >
                <option value="any">Any</option>
                <option value="moderate">Moderate (4-6h)</option>
                <option value="good">Good (6-8h)</option>
                <option value="excellent">Excellent (8h+)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-ash-400 mb-1">Max Budget (₹)</label>
              <input
                type="number"
                value={prefs.maxPriceInr || ''}
                onChange={e => setPrefs(p => ({ ...p, maxPriceInr: e.target.value ? parseInt(e.target.value) : undefined }))}
                placeholder="No limit"
                className="w-full px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 focus-luxury"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-ash-400 mb-1">Avoid Notes</label>
              <input
                type="text"
                value={prefs.avoidNotes?.join(', ') || ''}
                onChange={e => setPrefs(p => ({ ...p, avoidNotes: e.target.value.split(',').map(s => s.trim()).filter(Boolean) }))}
                placeholder="e.g., oud, leather, patchouli"
                className="w-full px-3 py-2 bg-obsidian-850 border border-glass-border rounded-lg text-xs text-ivory-100 focus-luxury"
              />
            </div>
          </div>
        </div>
      )}

      {/* Primary Recommendation */}
      {dailyRec.primary && (
        <div className="bg-gradient-to-br from-obsidian-700 to-obsidian-800 border border-gold-500/30 rounded-xl p-5 sm:p-6 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-gold-500/10 via-transparent to-transparent" />
          <div className="relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
              <div>
                <p className="text-xs font-medium text-gold-500 mb-1">Today's Top Pick</p>
                <h3 className="font-serif text-2xl font-semibold text-ivory-100">
                  {dailyRec.primary.brand} {dailyRec.primary.name}
                </h3>
                <p className="text-gold-400 font-medium mt-1">{dailyRec.primary.score}/100 Match</p>
              </div>
              <div className="flex items-center gap-2 text-right sm:w-48">
                <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg ${CONFIDENCE_STYLES[dailyRec.primary.confidence].bg} ${CONFIDENCE_STYLES[dailyRec.primary.confidence].text} ${CONFIDENCE_STYLES[dailyRec.primary.confidence].border} text-xs font-medium`}>
                  {CONFIDENCE_STYLES[dailyRec.primary.confidence].label}
                </div>
              </div>
            </div>

            <p className="text-sm text-ivory-100/90 leading-relaxed mb-4">
              {dailyRec.summary}
            </p>

            {dailyRec.weatherNote && (
              <p className="text-xs text-gold-400/80 flex items-center gap-1">
                <Cloud className="w-3 h-3" /> {dailyRec.weatherNote}
              </p>
            )}

            <div className="flex flex-wrap gap-2 mt-4">
              {dailyRec.primary.reasons.slice(0, 3).map((reason, i) => (
                <span key={i} className="px-2.5 py-1 bg-obsidian-850 border border-glass-border rounded-lg text-[10px] text-ash-400">
                  {reason}
                </span>
              ))}
            </div>

            <button
              onClick={() => onSelectFragrance(ownedFragrances.find(f => f.id === dailyRec.primary!.fragranceId)!)}
              className="mt-4 tactile-press inline-flex items-center gap-2 px-5 py-2.5 bg-gold-500 text-obsidian-900 font-semibold rounded-lg hover:bg-[#D5AA5C]"
            >
              View Details
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Alternative Recommendations */}
      {(dailyRec.alternatives.length > 0 || recommendations.length > 0) && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs font-medium text-gold-500">Alternatives</p>
              <h3 className="font-serif text-xl font-semibold text-ivory-100">Other Great Options</h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              ...dailyRec.alternatives,
              ...recommendations.filter(r => !dailyRec.alternatives.some(a => a.fragranceId === r.fragranceId))
            ].slice(0, 6).map((rec) => {
              const fragrance = ownedFragrances.find(f => f.id === rec.fragranceId);
              if (!fragrance) return null;

              const style = CONFIDENCE_STYLES[rec.confidence];

              return (
                <article
                  key={rec.fragranceId}
                  className="bg-obsidian-800 border border-glass-border rounded-xl p-4 space-y-3 tactile-press hover:border-gold-500/30 transition-colors"
                  onClick={() => onSelectFragrance(fragrance)}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-16 rounded-lg overflow-hidden shrink-0 border border-glass-border bg-obsidian-850 relative">
                      {fragrance.imageUrl ? (
                        <BottleImage src={fragrance.imageUrl} alt={fragrance.name} />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-ash-400 font-serif">
                          {fragrance.brand.slice(0, 3)}
                        </div>
                      )}
                      <div className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-medium ${style.bg} ${style.text} ${style.border}`}>
                        {rec.score}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-gold-500 truncate">{fragrance.brand}</p>
                      <h4 className="font-serif text-base font-semibold text-ivory-100 truncate">{fragrance.name}</h4>
                      <p className="text-[11px] text-ash-400">{fragrance.category}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {rec.reasons.slice(0, 2).map((reason, i) => (
                      <span key={i} className="px-2 py-0.5 bg-obsidian-850 border border-glass-border rounded text-[10px] text-ash-400">
                        {reason}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-glass-border">
                    <div className="flex items-center gap-2 text-[11px] text-ash-400">
                      <span className="flex items-center gap-1">
                        <Timer className="w-3 h-3" /> {rec.longevity}
                      </span>
                      <span className="flex items-center gap-1">
                        <Zap className="w-3 h-3" /> {rec.projection}
                      </span>
                    </div>
                    <span className="font-mono text-sm font-semibold text-gold-500 tabular-nums">
                      {formatInr(fragrance.pricing.sellingPriceInr)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Empty State */}
      {ownedFragrances.length === 0 && (
        <div className="bg-obsidian-800 border border-glass-border rounded-xl p-8 text-center">
          <Coffee className="w-12 h-12 mx-auto text-ash-400 mb-4" />
          <h3 className="font-serif text-xl text-ivory-100 mb-2">Add fragrances to your collection</h3>
          <p className="text-ash-400">Build your collection to get personalized daily recommendations</p>
        </div>
      )}
    </div>
  );
};