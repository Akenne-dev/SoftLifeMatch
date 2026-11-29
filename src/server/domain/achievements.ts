/**
 * Achievements: transparent, cosmetic recognition. They never unlock access to
 * people and are never required to use any feature.
 */
export interface AchievementStats {
  profileCompletion: number; // 0-100
  vibeAnswers: number;
  longestVibeStreak: number;
  hasLoveDna: boolean;
  activitiesJoined: number;
  activitiesHosted: number;
  matches: number;
  friendships: number;
  giftsSent: number;
  challengesCompleted: number;
  momentsPosted: number;
  photoVerified: boolean;
}

export interface AchievementDef {
  key: string;
  title: string;
  description: string;
  icon: string;
  target: number;
  progress: (s: AchievementStats) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { key: "profile_complete", title: "All about me", description: "Complete your profile", icon: "user-check", target: 100, progress: (s) => s.profileCompletion },
  { key: "verified", title: "Verified", description: "Complete photo verification", icon: "badge-check", target: 1, progress: (s) => (s.photoVerified ? 1 : 0) },
  { key: "love_dna", title: "Know thyself", description: "Discover your Love DNA", icon: "dna", target: 1, progress: (s) => (s.hasLoveDna ? 1 : 0) },
  { key: "vibe_rookie", title: "Vibe checker", description: "Answer 10 Vibe Check questions", icon: "sparkles", target: 10, progress: (s) => s.vibeAnswers },
  { key: "vibe_week", title: "Week of vibes", description: "Reach a 7-day Vibe Check streak", icon: "flame", target: 7, progress: (s) => s.longestVibeStreak },
  { key: "explorer", title: "Out and about", description: "Join 3 activities", icon: "compass", target: 3, progress: (s) => s.activitiesJoined },
  { key: "host", title: "The host", description: "Host your first activity", icon: "calendar-heart", target: 1, progress: (s) => s.activitiesHosted },
  { key: "social_circle", title: "Social circle", description: "Make 5 friend connections", icon: "users", target: 5, progress: (s) => s.friendships },
  { key: "first_spark", title: "First spark", description: "Get your first match", icon: "heart", target: 1, progress: (s) => s.matches },
  { key: "generous", title: "Generous soul", description: "Send 10 gifts", icon: "gift", target: 10, progress: (s) => s.giftsSent },
  { key: "challenger", title: "Game on", description: "Complete 3 challenges", icon: "trophy", target: 3, progress: (s) => s.challengesCompleted },
  { key: "storyteller", title: "Storyteller", description: "Share 5 moments", icon: "camera", target: 5, progress: (s) => s.momentsPosted },
];

export function evaluateAchievements(stats: AchievementStats) {
  return ACHIEVEMENTS.map((a) => {
    const progress = Math.min(a.target, Math.max(0, a.progress(stats)));
    return { key: a.key, title: a.title, description: a.description, icon: a.icon, target: a.target, progress, earned: progress >= a.target };
  });
}

/** Profile completion: a transparent checklist, used for a progress meter. */
export function profileCompletion(p: {
  hasPhoto: boolean;
  bio: string | null;
  interests: number;
  intentions: number;
  prompts: number;
  city: string | null;
  communicationStyle: string | null;
  hasLoveDna: boolean;
}): { percent: number; missing: string[] } {
  const checks: [boolean, string][] = [
    [p.hasPhoto, "Add a photo"],
    [Boolean(p.bio && p.bio.length >= 20), "Write a short bio"],
    [p.interests >= 3, "Pick at least 3 interests"],
    [p.intentions >= 1, "Share what you're looking for"],
    [p.prompts >= 2, "Answer 2 profile prompts"],
    [Boolean(p.city), "Add your city"],
    [Boolean(p.communicationStyle), "Share how you like to communicate"],
    [p.hasLoveDna, "Discover your Love DNA"],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), missing: checks.filter(([ok]) => !ok).map(([, m]) => m) };
}
