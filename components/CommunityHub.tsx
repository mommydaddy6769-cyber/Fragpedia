/**
 * Community Hub - Social features for fragrance enthusiasts
 */

import React, { useState, useMemo } from 'react';
import {
  Users, MessageSquare, Heart, Award, Star,
  Search, Filter, ChevronDown, Globe, BookOpen,
  TrendingUp, Crown, Coffee
} from 'lucide-react';
import { FragranceEntry } from '../types';
import {
  getCommunityProfiles,
  getCommunityPosts,
  getLeaderboard,
  createProfile,
  createPost,
  likePost,
  followUser,
  CommunityProfile,
  CommunityPost,
  LeaderboardEntry
} from '../src/services/community';
import { triggerHaptic } from '../src/utils/haptics';
import { formatInr } from '../src/utils/fragranceHelpers';
import { BottleImage } from './BottleImage';

interface CommunityHubProps {
  fragrances: FragranceEntry[];
  onSelectFragrance: (f: FragranceEntry) => void;
}

const TABS = [
  { id: 'feed', label: 'Feed', icon: <MessageSquare className="w-4 h-4" /> },
  { id: 'leaderboard', label: 'Leaderboard', icon: <Trophy className="w-4 h-4" /> },
  { id: 'discover', label: 'Discover', icon: <Users className="w-4 h-4" /> },
  { id: 'profile', label: 'My Profile', icon: <Coffee className="w-4 h-4" /> },
] as const;

type TabId = typeof TABS[number]['id'];

export const CommunityHub: React.FC<CommunityHubProps> = ({ fragrances, onSelectFragrance }) => {
  const [activeTab, setActiveTab] = useState<TabId>('feed');
  const [posts, setPosts] = useState(() => getCommunityPosts());
  const [profiles] = useState(() => getCommunityProfiles());
  const [leaderboard] = useState(() => getLeaderboard(fragrances, profiles));
  const [currentUser, setCurrentUser] = useState<CommunityProfile | null>(() => {
    const saved = localStorage.getItem('fragpedia_community_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostFragrance, setNewPostFragrance] = useState<FragranceEntry | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Initialize current user if not exists
  React.useEffect(() => {
    if (!currentUser && fragrances.length > 0) {
      const ownedFragrances = fragrances.filter(f => f.collectionStatus !== 'wishlist');
      const profile = createProfile('Anonymous Collector', ownedFragrances.map(f => f.id));
      setCurrentUser(profile);
      localStorage.setItem('fragpedia_community_user', JSON.stringify(profile));
    }
  }, [currentUser, fragrances]);

  const handleCreatePost = () => {
    if (!newPostContent.trim() || !currentUser) return;
    triggerHaptic('success');
    const post = createPost(currentUser.id, newPostContent.trim(), newPostFragrance?.id);
    setPosts(prev => [post, ...prev]);
    setNewPostContent('');
    setNewPostFragrance(null);
    setShowCreatePost(false);
  };

  const handleLike = (postId: string) => {
    triggerHaptic('tap');
    likePost(postId, currentUser?.id || 'anon');
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, likes: p.likes + 1, likedByCurrentUser: true } : p));
  };

  const handleFollow = (userId: string) => {
    triggerHaptic('tap');
    followUser(currentUser?.id || 'anon', userId);
    // Update local state would need profile refetch
  };

  const filteredPosts = useMemo(() => {
    return posts.filter(post => {
      if (!searchQuery.trim()) return true;
      const profile = profiles.find(p => p.id === post.authorId);
      return post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
             profile?.username.toLowerCase().includes(searchQuery.toLowerCase());
    });
  }, [posts, searchQuery, profiles]);

  const renderFeed = () => (
    <div className="space-y-4">
      {/* Create Post */}
      {currentUser && (
        <div className="card-surface rounded-xl p-4 space-y-3 animate-atelier-reveal">
          <div className="flex gap-3">
            <div className="w-10 h-10 rounded-full bg-gold-500/20 flex items-center justify-center shrink-0">
              <span className="font-semibold text-gold-500">{currentUser.username[0].toUpperCase()}</span>
            </div>
            <div className="flex-1">
              <textarea
                value={newPostContent}
                onChange={e => setNewPostContent(e.target.value)}
                placeholder="Share your scent of the day, a mini-review, or ask the community..."
                rows={3}
                className="input-luxury resize-none text-sm"
              />
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const ownedFragrances = fragrances.filter(f => f.collectionStatus !== 'wishlist');
                    if (ownedFragrances.length > 0) setNewPostFragrance(ownedFragrances[0]);
                  }}
                  className="btn-ghost text-xs"
                >
                  <Coffee className="w-3.5 h-3.5" />
                  Add Fragrance
                </button>
                <button
                  onClick={handleCreatePost}
                  disabled={!newPostContent.trim()}
                  className="btn-primary text-xs"
                >
                  Post
                </button>
              </div>
            </div>
          </div>
          {newPostFragrance && (
            <div className="flex items-center gap-2 bg-obsidian-850 rounded-lg p-2">
              <div className="w-8 h-10 rounded bg-obsidian-700 overflow-hidden shrink-0">
                {newPostFragrance.imageUrl && <BottleImage src={newPostFragrance.imageUrl} alt={newPostFragrance.name} />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{newPostFragrance.brand} {newPostFragrance.name}</p>
                <button
                  onClick={() => setNewPostFragrance(null)}
                  className="text-[11px] text-ash-500 hover:text-ash-400"
                >
                  Remove
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Posts Feed */}
      <div className="space-y-4" role="feed">
        {filteredPosts.length === 0 ? (
          <div className="card-surface rounded-xl p-8 text-center">
            <MessageSquare className="w-12 h-12 mx-auto text-ash-500 mb-3" />
            <h3 className="font-serif text-lg text-ivory-100 mb-1">No posts yet</h3>
            <p className="text-ash-400 text-sm">Be the first to share your fragrance journey!</p>
          </div>
        ) : (
          filteredPosts.map(post => {
            const author = profiles.find(p => p.id === post.authorId);
            const fragrance = post.fragranceId ? fragrances.find(f => f.id === post.fragranceId) : null;
            return (
              <article key={post.id} className="card-surface rounded-xl p-4 space-y-3 animate-atelier-reveal">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-gold-500/20 flex items-center justify-center shrink-0">
                    <span className="font-semibold text-gold-500">{author?.username[0]?.toUpperCase() || '?'}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-ivory-100">{author?.username || 'Anonymous'}</p>
                      <span className="text-ash-500 text-xs">{new Date(post.createdAt).toLocaleDateString()}</span>
                      {author?.badges?.map(badge => (
                        <span key={badge} className="badge badge-gold text-[10px]">{badge}</span>
                      ))}
                    </div>
                    <p className="text-ivory-200 mt-1 text-sm">{post.content}</p>
                    {fragrance && (
                      <button
                        onClick={() => onSelectFragrance(fragrance)}
                        className="mt-2 inline-flex items-center gap-2 p-2 bg-obsidian-850 rounded-lg hover:bg-obsidian-800 transition-colors"
                      >
                        <div className="w-8 h-10 rounded bg-obsidian-700 overflow-hidden shrink-0">
                          {fragrance.imageUrl && <BottleImage src={fragrance.imageUrl} alt={fragrance.name} />}
                        </div>
                        <span className="font-medium text-sm truncate max-w-xs">{fragrance.brand} {fragrance.name}</span>
                      </button>
                    )}
                    <div className="flex items-center gap-4 mt-2 pt-2 border-t border-white/[0.06]">
                      <button
                        onClick={() => handleLike(post.id)}
                        className={`btn-ghost text-xs flex items-center gap-1 ${post.likedByCurrentUser ? 'text-error-500' : ''}`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${post.likedByCurrentUser ? 'fill-current' : ''}`} />
                        <span>{post.likes}</span>
                      </button>
                      <button className="btn-ghost text-xs flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{post.comments?.length || 0}</span>
                      </button>
                      {author && author.id !== currentUser?.id && (
                        <button
                          onClick={() => handleFollow(author.id)}
                          className="btn-ghost text-xs flex items-center gap-1"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Follow</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderLeaderboard = () => (
    <div className="space-y-4">
      <div className="card-surface rounded-xl p-4 animate-atelier-reveal">
        <h3 className="font-serif text-lg text-ivory-100 mb-4">Top Collectors</h3>
        <div className="space-y-2">
          {leaderboard.slice(0, 10).map((entry, index) => (
            <div key={entry.userId} className="flex items-center gap-3 p-3 bg-obsidian-850 rounded-lg">
              <span className={`w-8 text-center font-mono font-bold ${index < 3 ? 'text-gold-500' : 'text-ash-500'}`}>
                #{index + 1}
              </span>
              <div className="w-10 h-10 rounded-full bg-gold-500/20 flex items-center justify-center shrink-0">
                <span className="font-semibold text-gold-500">{entry.username[0].toUpperCase()}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-ivory-100 truncate">{entry.username}</p>
                <p className="text-ash-400 text-xs">{entry.totalFragrances} fragrances · {entry.totalValue} value</p>
              </div>
              <div className="flex items-center gap-1 text-gold-500">
                <Crown className="w-4 h-4" />
                <span className="font-mono font-bold">{entry.score}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderDiscover = () => (
    <div className="space-y-4">
      <div className="card-surface rounded-xl p-4 animate-atelier-reveal">
        <div className="relative mb-4">
          <Search className="w-4 h-4 text-ash-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search users by username..."
            className="input-luxury pl-10"
          />
        </div>
        <div className="space-y-2">
          {profiles
            .filter(p => p.username.toLowerCase().includes(searchQuery.toLowerCase()))
            .slice(0, 20)
            .map(profile => (
              <button
                key={profile.id}
                onClick={() => handleFollow(profile.id)}
                className="w-full tactile-press flex items-center gap-3 p-3 bg-obsidian-850 rounded-lg hover:bg-obsidian-800 transition-colors text-left"
              >
                <div className="w-12 h-12 rounded-full bg-gold-500/20 flex items-center justify-center shrink-0">
                  <span className="font-semibold text-gold-500 text-lg">{profile.username[0].toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-ivory-100 truncate">{profile.username}</p>
                  <p className="text-ash-400 text-xs truncate">{profile.totalFragrances} fragrances · {profile.favoriteCategories?.slice(0, 3).join(', ') || 'No categories'}</p>
                </div>
                <span className={`badge badge-teal ${profile.isFollowing ? 'bg-teal-500/20 text-teal-400' : ''}`}>
                  {profile.isFollowing ? 'Following' : 'Follow'}
                </span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );

  const renderProfile = () => {
    if (!currentUser) return null;
    const userFragrances = fragrances.filter(f => currentUser.collectionIds.includes(f.id));
    return (
      <div className="space-y-4">
        <div className="card-surface rounded-xl p-6 animate-atelier-reveal">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-20 h-20 rounded-full bg-gold-500/20 flex items-center justify-center shrink-0">
              <span className="font-bold text-2xl text-gold-500">{currentUser.username[0].toUpperCase()}</span>
            </div>
            <div>
              <h3 className="font-serif text-xl font-medium text-ivory-100">{currentUser.username}</h3>
              <p className="text-ash-400 text-sm">Member since {new Date(currentUser.createdAt).toLocaleDateString()}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="p-4 bg-obsidian-850 rounded-lg">
              <p className="font-mono text-2xl font-bold text-gold-500">{userFragrances.length}</p>
              <p className="text-ash-400 text-xs">Fragrances</p>
            </div>
            <div className="p-4 bg-obsidian-850 rounded-lg">
              <p className="font-mono text-2xl font-bold text-gold-500">{currentUser.badges?.length || 0}</p>
              <p className="text-ash-400 text-xs">Badges</p>
            </div>
            <div className="p-4 bg-obsidian-850 rounded-lg">
              <p className="font-mono text-2xl font-bold text-gold-500">{currentUser.following?.length || 0}</p>
              <p className="text-ash-400 text-xs">Following</p>
            </div>
          </div>
        </div>
        <div className="card-surface rounded-xl p-4 animate-atelier-reveal">
          <h4 className="font-serif text-base font-medium text-ivory-100 mb-3">Your Collection</h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {userFragrances.slice(0, 8).map(f => (
              <button
                key={f.id}
                onClick={() => onSelectFragrance(f)}
                className="tactile-press card-surface rounded-lg overflow-hidden"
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
    );
  };

  const renderTab = () => {
    switch (activeTab) {
      case 'feed': return renderFeed();
      case 'leaderboard': return renderLeaderboard();
      case 'discover': return renderDiscover();
      case 'profile': return renderProfile();
      default: return renderFeed();
    }
  };

  return (
    <div className="animate-atelier-reveal max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <p className="text-xs font-medium text-gold-500">Community Hub</p>
        <h1 className="font-display text-3xl font-medium text-ivory-100 mt-1">Connect with Collectors</h1>
        <p className="text-ash-400 mt-1">Share discoveries, compare collections, earn badges</p>
      </div>

      {/* Tab Navigation */}
      <div className="glass-surface rounded-xl p-2" style={{ backdropFilter: 'blur(16px)' }}>
        <div className="flex flex-wrap gap-1" role="tablist">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => { triggerHaptic('select'); setActiveTab(tab.id); }}
              className={`tactile-press flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-gold-500 text-obsidian-950'
                  : 'text-ash-400 hover:text-ivory-100 hover:bg-obsidian-800/50'
              }`}
              role="tab"
              aria-selected={activeTab === tab.id}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="animate-fade-in">
        {renderTab()}
      </div>
    </div>
  );
};

// Need to import Trophy
import { Trophy } from 'lucide-react';