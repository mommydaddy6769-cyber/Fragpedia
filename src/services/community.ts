/**
 * Community Features - Sharing, following, public reviews, leaderboards
 */

export interface PublicProfile {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio: string;
  location?: string;
  joinedAt: number;
  stats: ProfileStats;
  isPublic: boolean;
}

export interface ProfileStats {
  totalFragrances: number;
  totalReviews: number;
  totalValue: number;
  avgRating: number;
  followers: number;
  following: number;
  helpfulVotes: number;
  badges: string[];
  uniqueBrands: number;
  uniqueCategories: number;
}

export interface PublicReview {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  fragranceId: string;
  fragranceName: string;
  brand: string;
  rating: number;
  title: string;
  content: string;
  projection: string;
  longevity: string;
  seasonWorn: string[];
  occasionWorn: string[];
  wouldBuyAgain: boolean;
  pros: string[];
  cons: string[];
  helpfulCount: number;
  createdAt: number;
  updatedAt: number;
  isVerifiedPurchase: boolean;
}

export interface CommunityPost {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  type: 'review' | 'sotd' | 'haul' | 'discussion' | 'question' | 'empties';
  title: string;
  content: string;
  fragranceIds: string[];
  images: string[];
  tags: string[];
  likes: number;
  comments: number;
  createdAt: number;
  isPinned: boolean;
}

export interface Comment {
  id: string;
  postId: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  content: string;
  parentId?: string; // For replies
  likes: number;
  createdAt: number;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  score: number;
  metric: 'collection_value' | 'review_count' | 'helpful_votes' | 'diversity' | 'longevity_expert' | 'projection_expert';
  period: 'all_time' | 'monthly' | 'weekly';
}

// In-memory stores (replace with Firebase in production)
const PROFILES_KEY = 'fragpedia_community_profiles';
const REVIEWS_KEY = 'fragpedia_public_reviews';
const POSTS_KEY = 'fragpedia_community_posts';
const COMMENTS_KEY = 'fragpedia_comments';
const FOLLOWS_KEY = 'fragpedia_follows';
const LIKES_KEY = 'fragpedia_likes';
const CURRENT_USER_KEY = 'fragpedia_current_user';

interface StoredData<T> {
  data: T;
  timestamp: number;
}

function getStorage<T>(key: string, defaultValue: T): T {
  try {
    const stored = localStorage.getItem(key);
    if (stored) {
      const parsed: StoredData<T> = JSON.parse(stored);
      return parsed.data;
    }
  } catch {}
  return defaultValue;
}

function setStorage<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
  } catch (e) {
    console.error('Storage failed:', e);
  }
}

// Current user management
export function getCurrentUser(): PublicProfile | null {
  return getStorage<PublicProfile | null>(CURRENT_USER_KEY, null);
}

export function setCurrentUser(user: PublicProfile | null): void {
  setStorage(CURRENT_USER_KEY, user);
}

export function createAnonymousUser(): PublicProfile {
  const user: PublicProfile = {
    userId: `user_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    username: `fragrance_lover_${Math.random().toString(36).slice(2, 6)}`,
    displayName: 'Fragrance Enthusiast',
    bio: 'New to the community!',
    joinedAt: Date.now(),
    stats: {
      totalFragrances: 0,
      totalReviews: 0,
      totalValue: 0,
      avgRating: 0,
      followers: 0,
      following: 0,
      helpfulVotes: 0,
      badges: ['Newcomer'],
      uniqueBrands: 0,
      uniqueCategories: 0,
    },
    isPublic: true,
  };
  setCurrentUser(user);
  saveProfile(user);
  return user;
}

export function updateCurrentUser(updates: Partial<PublicProfile>): PublicProfile | null {
  const user = getCurrentUser();
  if (!user) return null;

  const updated = { ...user, ...updates };
  setCurrentUser(updated);
  saveProfile(updated);
  return updated;
}

// Profile management
function saveProfile(profile: PublicProfile): void {
  const profiles = getStorage<Record<string, PublicProfile>>(PROFILES_KEY, {});
  profiles[profile.userId] = profile;
  setStorage(PROFILES_KEY, profiles);
}

export function getProfile(userId: string): PublicProfile | null {
  const profiles = getStorage<Record<string, PublicProfile>>(PROFILES_KEY, {});
  return profiles[userId] || null;
}

export function getPublicProfiles(limit = 50): PublicProfile[] {
  const profiles = getStorage<Record<string, PublicProfile>>(PROFILES_KEY, {});
  return Object.values(profiles)
    .filter(p => p.isPublic)
    .sort((a, b) => b.stats.totalFragrances - a.stats.totalFragrances)
    .slice(0, limit);
}

export function searchProfiles(query: string): PublicProfile[] {
  const profiles = getStorage<Record<string, PublicProfile>>(PROFILES_KEY, {});
  const q = query.toLowerCase();
  return Object.values(profiles)
    .filter(p => p.isPublic && (
      p.username.toLowerCase().includes(q) ||
      p.displayName.toLowerCase().includes(q) ||
      p.bio.toLowerCase().includes(q)
    ))
    .slice(0, 20);
}

// Follow system
export function followUser(targetUserId: string): boolean {
  const currentUser = getCurrentUser();
  if (!currentUser || currentUser.userId === targetUserId) return false;

  const follows = getStorage<Record<string, string[]>>(FOLLOWS_KEY, {});
  const userFollows = follows[currentUser.userId] || [];

  if (userFollows.includes(targetUserId)) return false; // Already following

  userFollows.push(targetUserId);
  follows[currentUser.userId] = userFollows;
  setStorage(FOLLOWS_KEY, follows);

  // Update stats
  const targetProfile = getProfile(targetUserId);
  if (targetProfile) {
    targetProfile.stats.followers++;
    saveProfile(targetProfile);
  }
  currentUser.stats.following++;
  saveProfile(currentUser);
  setCurrentUser(currentUser);

  return true;
}

export function unfollowUser(targetUserId: string): boolean {
  const currentUser = getCurrentUser();
  if (!currentUser) return false;

  const follows = getStorage<Record<string, string[]>>(FOLLOWS_KEY, {});
  const userFollows = follows[currentUser.userId] || [];
  const idx = userFollows.indexOf(targetUserId);
  if (idx === -1) return false;

  userFollows.splice(idx, 1);
  follows[currentUser.userId] = userFollows;
  setStorage(FOLLOWS_KEY, follows);

  // Update stats
  const targetProfile = getProfile(targetUserId);
  if (targetProfile) {
    targetProfile.stats.followers = Math.max(0, targetProfile.stats.followers - 1);
    saveProfile(targetProfile);
  }
  currentUser.stats.following = Math.max(0, currentUser.stats.following - 1);
  saveProfile(currentUser);
  setCurrentUser(currentUser);

  return true;
}

export function isFollowing(targetUserId: string): boolean {
  const currentUser = getCurrentUser();
  if (!currentUser) return false;
  const follows = getStorage<Record<string, string[]>>(FOLLOWS_KEY, {});
  return (follows[currentUser.userId] || []).includes(targetUserId);
}

export function getFollowers(userId: string): PublicProfile[] {
  const follows = getStorage<Record<string, string[]>>(FOLLOWS_KEY, {});
  const followerIds = Object.entries(follows)
    .filter(([, following]) => following.includes(userId))
    .map(([uid]) => uid);

  return followerIds.map(id => getProfile(id)).filter(Boolean) as PublicProfile[];
}

export function getFollowing(userId: string): PublicProfile[] {
  const follows = getStorage<Record<string, string[]>>(FOLLOWS_KEY, {});
  const followingIds = follows[userId] || [];

  return followingIds.map(id => getProfile(id)).filter(Boolean) as PublicProfile[];
}

// Public Reviews
export function submitPublicReview(review: Omit<PublicReview, 'id' | 'createdAt' | 'updatedAt' | 'helpfulCount'>): PublicReview {
  const currentUser = getCurrentUser();
  if (!currentUser) throw new Error('Not logged in');

  const newReview: PublicReview = {
    ...review,
    id: `review_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    userId: currentUser.userId,
    username: currentUser.username,
    displayName: currentUser.displayName,
    avatarUrl: currentUser.avatarUrl,
    helpfulCount: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const reviews = getStorage<PublicReview[]>(REVIEWS_KEY, []);
  reviews.unshift(newReview);
  setStorage(REVIEWS_KEY, reviews);

  // Update user stats
  currentUser.stats.totalReviews++;
  currentUser.stats.avgRating = calculateAvgRating(currentUser.userId);
  currentUser.stats.helpfulVotes = calculateHelpfulVotes(currentUser.userId);
  saveProfile(currentUser);
  setCurrentUser(currentUser);

  // Award badges
  awardBadges(currentUser);

  return newReview;
}

function calculateAvgRating(userId: string): number {
  const reviews = getStorage<PublicReview[]>(REVIEWS_KEY, []);
  const userReviews = reviews.filter(r => r.userId === userId);
  if (userReviews.length === 0) return 0;
  return userReviews.reduce((sum, r) => sum + r.rating, 0) / userReviews.length;
}

function calculateHelpfulVotes(userId: string): number {
  const reviews = getStorage<PublicReview[]>(REVIEWS_KEY, []);
  return reviews.filter(r => r.userId === userId).reduce((sum, r) => sum + r.helpfulCount, 0);
}

function awardBadges(user: PublicProfile): void {
  const badges = new Set(user.stats.badges);

  if (user.stats.totalReviews >= 1) badges.add('Reviewer');
  if (user.stats.totalReviews >= 10) badges.add('Prolific Reviewer');
  if (user.stats.totalReviews >= 50) badges.add('Critic');
  if (user.stats.totalReviews >= 100) badges.add('Fragrance Authority');

  if (user.stats.totalFragrances >= 10) badges.add('Collector');
  if (user.stats.totalFragrances >= 50) badges.add('Curator');
  if (user.stats.totalFragrances >= 100) badges.add('Connoisseur');
  if (user.stats.totalFragrances >= 200) badges.add('Olfactory Library');

  if (user.stats.followers >= 10) badges.add('Influencer');
  if (user.stats.followers >= 100) badges.add('Trendsetter');
  if (user.stats.followers >= 500) badges.add('Icon');

  if (user.stats.helpfulVotes >= 50) badges.add('Helpful Voice');
  if (user.stats.helpfulVotes >= 200) badges.add('Community Pillar');

  user.stats.badges = Array.from(badges);
}

export function getPublicReviews(fragranceId?: string, limit = 20): PublicReview[] {
  const reviews = getStorage<PublicReview[]>(REVIEWS_KEY, []);
  let filtered = reviews;

  if (fragranceId) {
    filtered = reviews.filter(r => r.fragranceId === fragranceId);
  }

  return filtered
    .sort((a, b) => b.helpfulCount - a.helpfulCount || b.createdAt - a.createdAt)
    .slice(0, limit);
}

export function markReviewHelpful(reviewId: string): boolean {
  const currentUser = getCurrentUser();
  if (!currentUser) return false;

  const likes = getStorage<Record<string, string[]>>(LIKES_KEY, {});
  const reviewLikes = likes[reviewId] || [];

  if (reviewLikes.includes(currentUser.userId)) return false; // Already liked

  reviewLikes.push(currentUser.userId);
  likes[reviewId] = reviewLikes;
  setStorage(LIKES_KEY, likes);

  // Update review
  const reviews = getStorage<PublicReview[]>(REVIEWS_KEY, []);
  const review = reviews.find(r => r.id === reviewId);
  if (review) {
    review.helpfulCount++;
    review.updatedAt = Date.now();
    setStorage(REVIEWS_KEY, reviews);

    // Update author stats
    const author = getProfile(review.userId);
    if (author) {
      author.stats.helpfulVotes++;
      saveProfile(author);
    }
  }

  return true;
}

export function hasUserLikedReview(reviewId: string): boolean {
  const currentUser = getCurrentUser();
  if (!currentUser) return false;
  const likes = getStorage<Record<string, string[]>>(LIKES_KEY, {});
  return (likes[reviewId] || []).includes(currentUser.userId);
}

// Community Posts
export function createPost(post: Omit<CommunityPost, 'id' | 'createdAt' | 'likes' | 'comments'>): CommunityPost {
  const currentUser = getCurrentUser();
  if (!currentUser) throw new Error('Not logged in');

  const newPost: CommunityPost = {
    ...post,
    id: `post_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    userId: currentUser.userId,
    username: currentUser.username,
    displayName: currentUser.displayName,
    avatarUrl: currentUser.avatarUrl,
    likes: 0,
    comments: 0,
    createdAt: Date.now(),
  };

  const posts = getStorage<CommunityPost[]>(POSTS_KEY, []);
  posts.unshift(newPost);
  setStorage(POSTS_KEY, posts);

  return newPost;
}

export function getPosts(type?: CommunityPost['type'], limit = 20): CommunityPost[] {
  const posts = getStorage<CommunityPost[]>(POSTS_KEY, []);
  let filtered = posts;

  if (type) {
    filtered = posts.filter(p => p.type === type);
  }

  return filtered
    .sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0) || b.createdAt - a.createdAt)
    .slice(0, limit);
}

export function getFeedPosts(limit = 20): CommunityPost[] {
  const currentUser = getCurrentUser();
  if (!currentUser) return getPosts(undefined, limit);

  const following = getFollowing(currentUser.userId).map(p => p.userId);
  following.push(currentUser.userId); // Include own posts

  const posts = getStorage<CommunityPost[]>(POSTS_KEY, []);
  return posts
    .filter(p => following.includes(p.userId))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}

export function likePost(postId: string): boolean {
  const currentUser = getCurrentUser();
  if (!currentUser) return false;

  const likes = getStorage<Record<string, string[]>>(LIKES_KEY, {});
  const postLikes = likes[`post_${postId}`] || [];

  if (postLikes.includes(currentUser.userId)) return false;

  postLikes.push(currentUser.userId);
  likes[`post_${postId}`] = postLikes;
  setStorage(LIKES_KEY, likes);

  const posts = getStorage<CommunityPost[]>(POSTS_KEY, []);
  const post = posts.find(p => p.id === postId);
  if (post) {
    post.likes++;
    setStorage(POSTS_KEY, posts);
  }

  return true;
}

export function hasUserLikedPost(postId: string): boolean {
  const currentUser = getCurrentUser();
  if (!currentUser) return false;
  const likes = getStorage<Record<string, string[]>>(LIKES_KEY, {});
  return (likes[`post_${postId}`] || []).includes(currentUser.userId);
}

// Comments
export function addComment(comment: Omit<Comment, 'id' | 'createdAt' | 'likes'>): Comment {
  const currentUser = getCurrentUser();
  if (!currentUser) throw new Error('Not logged in');

  const newComment: Comment = {
    ...comment,
    id: `comment_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    userId: currentUser.userId,
    username: currentUser.username,
    displayName: currentUser.displayName,
    avatarUrl: currentUser.avatarUrl,
    likes: 0,
    createdAt: Date.now(),
  };

  const comments = getStorage<Comment[]>(COMMENTS_KEY, []);
  comments.push(newComment);
  setStorage(COMMENTS_KEY, comments);

  // Update post comment count
  const posts = getStorage<CommunityPost[]>(POSTS_KEY, []);
  const post = posts.find(p => p.id === comment.postId);
  if (post) {
    post.comments++;
    setStorage(POSTS_KEY, posts);
  }

  return newComment;
}

export function getComments(postId: string): Comment[] {
  const comments = getStorage<Comment[]>(COMMENTS_KEY, []);
  return comments
    .filter(c => c.postId === postId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

// Leaderboards
export function getLeaderboard(
  metric: LeaderboardEntry['metric'],
  period: LeaderboardEntry['period'] = 'all_time',
  limit = 10
): LeaderboardEntry[] {
  const profiles = getStorage<Record<string, PublicProfile>>(PROFILES_KEY, {});
  const users = Object.values(profiles).filter(p => p.isPublic);

  let scored: LeaderboardEntry[] = [];

  for (const user of users) {
    let score = 0;

    switch (metric) {
      case 'collection_value':
        score = user.stats.totalValue;
        break;
      case 'review_count':
        score = user.stats.totalReviews;
        break;
      case 'helpful_votes':
        score = user.stats.helpfulVotes;
        break;
      case 'diversity':
        score = user.stats.uniqueBrands * 10 + user.stats.uniqueCategories * 5; // Approximate
        break;
      case 'longevity_expert':
        // Would need review analysis
        score = user.stats.totalReviews;
        break;
      case 'projection_expert':
        score = user.stats.totalReviews;
        break;
    }

    scored.push({
      rank: 0,
      userId: user.userId,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      score,
      metric,
      period,
    });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

export function getUserRank(userId: string, metric: LeaderboardEntry['metric']): number {
  const leaderboard = getLeaderboard(metric, 'all_time', 1000);
  const entry = leaderboard.find(e => e.userId === userId);
  return entry?.rank || 0;
}

// Activity feed for followed users
export function getActivityFeed(limit = 30): Array<{ type: string; data: any; timestamp: number }> {
  const currentUser = getCurrentUser();
  if (!currentUser) return [];

  const following = getFollowing(currentUser.userId).map(p => p.userId);
  const activities: Array<{ type: string; data: any; timestamp: number }> = [];

  // Recent reviews
  const reviews = getStorage<PublicReview[]>(REVIEWS_KEY, []);
  for (const review of reviews.filter(r => following.includes(r.userId)).slice(0, 10)) {
    activities.push({
      type: 'review',
      data: review,
      timestamp: review.createdAt,
    });
  }

  // Recent posts
  const posts = getStorage<CommunityPost[]>(POSTS_KEY, []);
  for (const post of posts.filter(p => following.includes(p.userId)).slice(0, 10)) {
    activities.push({
      type: 'post',
      data: post,
      timestamp: post.createdAt,
    });
  }

  return activities
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, limit);
}