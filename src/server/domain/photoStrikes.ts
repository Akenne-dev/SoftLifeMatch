/** Why a moderator removes a photo, and whether that earns the member a strike. */
export const PHOTO_STRIKE_LIMIT = 3;

export const PHOTO_REMOVAL_CATEGORIES = {
  SENSITIVE: { label: "Sensitive or sexual content", strike: true },
  VIOLENCE: { label: "Violent or graphic content", strike: true },
  FAKE_OR_STOLEN: { label: "Fake, stolen or someone else's photo", strike: true },
  UNDERAGE: { label: "Appears to be under 18", strike: true },
  HATE_OR_ABUSE: { label: "Hateful or abusive content", strike: true },
  SPAM_OR_ADS: { label: "Advertising, contact details or spam", strike: true },
  LOW_QUALITY: { label: "Blurry, dark or unclear photo", strike: false },
  OTHER: { label: "Something else", strike: false },
} as const;

export type PhotoRemovalCategory = keyof typeof PHOTO_REMOVAL_CATEGORIES;

export function categoryLabel(category: string): string {
  return PHOTO_REMOVAL_CATEGORIES[category as PhotoRemovalCategory]?.label ?? "Breaking the community guidelines";
}
