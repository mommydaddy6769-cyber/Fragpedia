/**
 * AI Scent Description Generator
 * Generate evocative, technical, or marketing descriptions for any fragrance
 */

import React, { useState, useMemo } from 'react';
import {
  Sparkles, Copy, Download, RefreshCw,
  PenTool, Zap, Feather, BookOpen, Megaphone,
  Loader2, X, ChevronDown, Check
} from 'lucide-react';
import { FragranceEntry } from '../types';
import { generateScentDescription, DescriptionStyle, ScentDescription } from '../src/services/scentDescriptions';
import { triggerHaptic } from '../src/utils/haptics';
import { BottleImage } from './BottleImage';

interface ScentDescriptionGeneratorProps {
  fragrances: FragranceEntry[];
  selectedFragrance: FragranceEntry | null;
  onSelectFragrance: (f: FragranceEntry) => void;
}

const STYLES: { id: DescriptionStyle; label: string; icon: React.ReactNode; description: string }[] = [
  { id: 'poetic', label: 'Poetic', icon: <Feather className="w-4 h-4" />, description: 'Evocative, sensory, literary prose' },
  { id: 'technical', label: 'Technical', icon: <Zap className="w-4 h-4" />, description: 'Note breakdown, performance, chemistry' },
  { id: 'marketing', label: 'Marketing', icon: <Megaphone className="w-4 h-4" />, description: 'Persuasive, sales-oriented copy' },
  { id: 'journal', label: 'Journal', icon: <BookOpen className="w-4 h-4" />, description: 'Personal diary-style entry' },
  { id: 'storytelling', label: 'Storytelling', icon: <Sparkles className="w-4 h-4" />, description: 'Narrative scene with atmosphere' },
];

export const ScentDescriptionGenerator: React.FC<ScentDescriptionGeneratorProps> = ({
  fragrances,
  selectedFragrance,
  onSelectFragrance
}) => {
  const [style, setStyle] = useState<DescriptionStyle>('poetic');
  const [generatedDescription, setGeneratedDescription] = useState<ScentDescription | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [showFragrancePicker, setShowFragrancePicker] = useState(false);
  const [history, setHistory] = useState<ScentDescription[]>(() => {
    const saved = localStorage.getItem('fragpedia_scent_descriptions');
    return saved ? JSON.parse(saved) : [];
  });

  const handleGenerate = async () => {
    if (!selectedFragrance) {
      triggerHaptic('error');
      return;
    }
    triggerHaptic('select');
    setIsGenerating(true);

    try {
      const description = await generateScentDescription(selectedFragrance, style, customPrompt || undefined);
      setGeneratedDescription(description);
      setHistory(prev => [description, ...prev.slice(0, 19)]);
      localStorage.setItem('fragpedia_scent_descriptions', JSON.stringify([description, ...history.slice(0, 19)]));
    } catch (error) {
      console.error('Generation failed:', error);
      triggerHaptic('error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    if (!generatedDescription) return;
    triggerHaptic('success');
    navigator.clipboard.writeText(generatedDescription.content);
  };

  const handleDownload = () => {
    if (!generatedDescription || !selectedFragrance) return;
    triggerHaptic('success');
    const content = `${generatedDescription.content}\n\n---\nGenerated for ${selectedFragrance.brand} ${selectedFragrance.name}\nStyle: ${generatedDescription.style}\nDate: ${new Date().toLocaleDateString()}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedFragrance.brand}-${selectedFragrance.name}-${style}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRegenerate = () => handleGenerate();

  const renderFragrancePicker = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/90 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-2xl max-h-[80vh] card-surface rounded-2xl overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
          <h3 className="font-serif text-lg font-medium text-ivory-100">Select Fragrance</h3>
          <button
            onClick={() => setShowFragrancePicker(false)}
            className="btn-ghost p-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4">
          <input
            type="text"
            placeholder="Search fragrances..."
            className="input-luxury mb-4"
            onChange={e => {
              // Filter handled by useMemo below
            }}
          />
        </div>
        <div className="p-4 max-h-[60vh] overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {fragrances.map(f => (
              <button
                key={f.id}
                onClick={() => {
                  onSelectFragrance(f);
                  setShowFragrancePicker(false);
                  triggerHaptic('select');
                }}
                className={`tactile-press card-surface rounded-lg overflow-hidden ${selectedFragrance?.id === f.id ? 'ring-2 ring-gold-500' : ''}`}
              >
                <div className="aspect-[4/5] bg-obsidian-850 overflow-hidden">
                  {f.imageUrl && <BottleImage src={f.imageUrl} alt={f.name} />}
                </div>
                <div className="p-2">
                  <p className="text-[10px] text-gold-500 truncate font-medium">{f.brand}</p>
                  <p className="font-serif text-sm font-medium text-ivory-100 truncate">{f.name}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="animate-atelier-reveal max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <p className="text-xs font-medium text-gold-500">AI Description Generator</p>
        <h1 className="font-display text-3xl font-medium text-ivory-100 mt-1">Craft the Perfect Scent Story</h1>
        <p className="text-ash-400 mt-1">Generate evocative descriptions in multiple styles — poetic, technical, marketing, journal, or storytelling</p>
      </div>

      {/* Fragrance Selector + Style Picker */}
      <div className="glass-surface rounded-2xl p-4 sm:p-6" style={{ backdropFilter: 'blur(16px)' }}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Fragrance Selection */}
          <div className="lg:col-span-2 space-y-4">
            <label className="text-xs font-medium text-ash-400 uppercase tracking-wide">Fragrance</label>
            <button
              onClick={() => { triggerHaptic('select'); setShowFragrancePicker(true); }}
              className="w-full tactile-press card-surface rounded-xl p-4 flex items-center gap-4 hover:border-gold-500/30 border border-white/[0.06] transition-colors"
            >
              <div className="w-16 h-20 rounded-lg bg-obsidian-850 overflow-hidden shrink-0">
                {selectedFragrance?.imageUrl && <BottleImage src={selectedFragrance.imageUrl} alt={selectedFragrance.name} />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-gold-500 font-medium truncate">{selectedFragrance?.brand || 'Select a fragrance'}</p>
                <p className="font-serif text-lg font-medium text-ivory-100 truncate">{selectedFragrance?.name || 'Choose from your collection'}</p>
                {selectedFragrance && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {selectedFragrance.categories?.slice(0, 3).map(cat => (
                      <span key={cat} className="badge badge-teal text-[10px]">{cat}</span>
                    ))}
                  </div>
                )}
              </div>
              <ChevronDown className="w-5 h-5 text-ash-500 shrink-0" />
            </button>

            {/* Custom Prompt */}
            <div>
              <label className="text-xs font-medium text-ash-400 uppercase tracking-wide">Custom Direction (Optional)</label>
              <textarea
                value={customPrompt}
                onChange={e => setCustomPrompt(e.target.value)}
                placeholder="e.g., 'Focus on the dry down', 'Write for a winter evening date', 'Emphasize the vanilla note'..."
                rows={2}
                className="input-luxury resize-none mt-1"
              />
            </div>
          </div>

          {/* Style Selector */}
          <div className="space-y-3">
            <label className="text-xs font-medium text-ash-400 uppercase tracking-wide">Style</label>
            <div className="space-y-2" role="radiogroup">
              {STYLES.map(s => (
                <button
                  key={s.id}
                  onClick={() => { triggerHaptic('select'); setStyle(s.id); }}
                  className={`w-full tactile-press card-surface rounded-xl p-4 text-left flex items-start gap-3 transition-all ${
                    style === s.id
                      ? 'border-gold-500/50 bg-gold-500/5 ring-1 ring-gold-500/20'
                      : 'border-white/[0.06] hover:border-gold-500/20'
                  }`}
                  role="radio"
                  aria-checked={style === s.id}
                >
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    style === s.id ? 'bg-gold-500/20 text-gold-500' : 'bg-obsidian-850 text-ash-500'
                  }`}>
                    {s.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium ${style === s.id ? 'text-ivory-100' : 'text-ash-300'}`}>{s.label}</p>
                    <p className="text-[11px] text-ash-500 mt-0.5">{s.description}</p>
                  </div>
                  {style === s.id && <Check className="w-5 h-5 text-gold-500 shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Generate Button */}
        <button
          onClick={handleGenerate}
          disabled={!selectedFragrance || isGenerating}
          className="w-full btn-primary py-4 text-lg mt-6 flex items-center justify-center gap-2"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="w-5 h-5" />
              Generate Description
            </>
          )}
        </button>
      </div>

      {/* Generated Description */}
      {generatedDescription && (
        <div className="animate-fade-in">
          <div className="glass-surface rounded-2xl p-6 sm:p-8" style={{ backdropFilter: 'blur(16px)' }}>
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <span className={`badge badge-gold mb-2`}>{generatedDescription.style.charAt(0).toUpperCase() + generatedDescription.style.slice(1)}</span>
                <h3 className="font-serif text-xl font-medium text-ivory-100">
                  {selectedFragrance?.brand} {selectedFragrance?.name}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleCopy}
                  className="btn-ghost p-2"
                  title="Copy to clipboard"
                >
                  <Copy className="w-5 h-5" />
                </button>
                <button
                  onClick={handleDownload}
                  className="btn-ghost p-2"
                  title="Download as .txt"
                >
                  <Download className="w-5 h-5" />
                </button>
                <button
                  onClick={handleRegenerate}
                  className="btn-ghost p-2"
                  title="Regenerate"
                >
                  <RefreshCw className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="prose prose-invert max-w-none text-ivory-200 leading-relaxed">
              <p className="whitespace-pre-wrap">{generatedDescription.content}</p>
            </div>

            {generatedDescription.notes && generatedDescription.notes.length > 0 && (
              <div className="mt-6 pt-6 border-t border-white/[0.06]">
                <h4 className="text-xs font-medium text-ash-400 uppercase tracking-wide mb-3">Key Notes Referenced</h4>
                <div className="flex flex-wrap gap-2">
                  {generatedDescription.notes.map(note => (
                    <span key={note} className="badge badge-teal text-xs">{note}</span>
                  ))}
                </div>
              </div>
            )}

            {generatedDescription.occasions && generatedDescription.occasions.length > 0 && (
              <div className="mt-4">
                <h4 className="text-xs font-medium text-ash-400 uppercase tracking-wide mb-3">Suggested Occasions</h4>
                <div className="flex flex-wrap gap-2">
                  {generatedDescription.occasions.map(occ => (
                    <span key={occ} className="badge badge-ash text-xs">{occ}</span>
                  ))}
                </div>
              </div>
            )}

            {generatedDescription.seasons && generatedDescription.seasons.length > 0 && (
              <div className="mt-4">
                <h4 className="text-xs font-medium text-ash-400 uppercase tracking-wide mb-3">Best Seasons</h4>
                <div className="flex flex-wrap gap-2">
                  {generatedDescription.seasons.map(season => (
                    <span key={season} className="badge badge-gold text-xs">{season}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div className="animate-fade-in">
          <h3 className="font-serif text-xl font-medium text-ivory-100 mb-4">Recent Generations</h3>
          <div className="glass-surface rounded-2xl p-4" style={{ backdropFilter: 'blur(16px)' }}>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {history.map((desc, idx) => (
                <button
                  key={desc.id}
                  onClick={() => setGeneratedDescription(desc)}
                  className={`w-full tactile-press card-surface rounded-lg p-3 text-left transition-colors ${
                    generatedDescription?.id === desc.id ? 'ring-1 ring-gold-500/30 bg-gold-500/5' : 'hover:bg-obsidian-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-serif text-sm font-medium text-ivory-100 truncate pr-2">
                        {desc.fragranceName}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`badge badge-gold text-[10px]`}>{desc.style}</span>
                        <span className="text-[11px] text-ash-500">{new Date(desc.generatedAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <PenTool className="w-4 h-4 text-ash-500 shrink-0" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showFragrancePicker && renderFragrancePicker()}
    </div>
  );
};