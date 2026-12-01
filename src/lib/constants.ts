/**
 * Product vocabulary shared by the UI and the server. Values equal the GraphQL
 * enum names and the database CHECK-constraint values.
 */

export const BRAND = {
  name: "SoftLifeMatch",
  tagline: "Your people. Your pace. Your story.",
  positioning: "Meet people. Catch vibes. Find your person.",
} as const;

export type ConnectionMode = "DATING" | "FRIENDSHIP";
export type DiscoveryMode = ConnectionMode | "COMBINED";

export const INTENTIONS = ["FRIENDSHIP", "ACTIVITY_PARTNER", "CASUAL", "SLOW_DATING", "SERIOUS", "UNCERTAIN"] as const;
export type Intention = (typeof INTENTIONS)[number];

export const INTENTION_INFO: Record<
  Intention,
  { label: string; short: string; description: string; examples: string[]; family: "platonic" | "romantic" | "open" }
> = {
  FRIENDSHIP: {
    label: "Friendship",
    short: "New friends",
    description: "Platonic connections and a bigger social circle.",
    examples: ["New friends", "People to explore the city with", "Build a social circle"],
    family: "platonic",
  },
  ACTIVITY_PARTNER: {
    label: "Activity partners",
    short: "Activity buddies",
    description: "People to do things with: gym, concerts, travel, food, games.",
    examples: ["Gym buddies", "Concert companions", "Travel buddies", "Study partners"],
    family: "platonic",
  },
  CASUAL: {
    label: "Casual discovery",
    short: "Casual dating",
    description: "Flirting, fun dates and seeing where things go, without immediate commitment.",
    examples: ["Casual dating", "Open to seeing where things go", "Fun connections"],
    family: "romantic",
  },
  SLOW_DATING: {
    label: "Slow dating",
    short: "Slow dating",
    description: "Getting to know someone gradually. Emotional connection before labels.",
    examples: ["Meaningful conversations", "No rushing into labels", "Intentional but relaxed"],
    family: "romantic",
  },
  SERIOUS: {
    label: "Serious relationship",
    short: "Something serious",
    description: "Looking for commitment, long-term compatibility and exclusivity.",
    examples: ["Committed relationship", "Long-term compatibility", "Marriage-minded, where it fits"],
    family: "romantic",
  },
  UNCERTAIN: {
    label: "Still figuring it out",
    short: "Open to see",
    description: "Open to different possibilities and happy to let things develop naturally.",
    examples: ["Open to possibilities", "Let it develop naturally"],
    family: "open",
  },
};

/** "What's Your Connection Energy?" — an approach, never a ranking of worth. */
export const ENERGY_LEVELS: { level: number; label: string; description: string }[] = [
  { level: 1, label: "No strings attached", description: "Keeping things free and uncomplicated." },
  { level: 2, label: "Just vibes", description: "Here for good company and good energy." },
  { level: 3, label: "Open to possibilities", description: "No fixed plan; curious where things lead." },
  { level: 4, label: "Casual but intentional", description: "Relaxed, but honest about what you want." },
  { level: 5, label: "Slow and steady", description: "Taking time, letting trust build naturally." },
  { level: 6, label: "Getting to know someone", description: "Actively investing in learning about a person." },
  { level: 7, label: "Emotionally invested", description: "Ready to show up with care and consistency." },
  { level: 8, label: "Looking for exclusivity", description: "Hoping to focus on one person." },
  { level: 9, label: "Serious and intentional", description: "Dating with a long-term future in mind." },
  { level: 10, label: "Ready to build something lasting", description: "Looking for a partner to build a life with." },
];

export const GENDERS = ["WOMAN", "MAN", "NON_BINARY", "OTHER"] as const;
export type Gender = (typeof GENDERS)[number];
export const GENDER_LABEL: Record<Gender, string> = {
  WOMAN: "Woman",
  MAN: "Man",
  NON_BINARY: "Non-binary",
  OTHER: "Self-described",
};

/** A few clear choices describe someone better than a long list. */
export const MAX_ENERGY_LEVELS = 2;
export const MIN_INTERESTS = 3;
export const MAX_INTERESTS_PER_TOPIC = 2;

export const COMMUNICATION_STYLES = ["TEXTER", "CALLER", "VOICE_NOTES", "IN_PERSON", "MIX"] as const;
export type CommunicationStyle = (typeof COMMUNICATION_STYLES)[number];
export const COMMUNICATION_LABEL: Record<CommunicationStyle, string> = {
  TEXTER: "Texts",
  CALLER: "Phone calls",
  VOICE_NOTES: "Voice notes",
  IN_PERSON: "In person",
  MIX: "A bit of everything",
};

export const LOVE_LANGUAGE_LABEL: Record<string, string> = {
  WORDS: "Kind words",
  TIME: "Quality time",
  SERVICE: "Acts of service",
  GIFTS: "Thoughtful gifts",
  TOUCH: "Physical affection",
};

export const CORE_VALUE_LABEL: Record<string, string> = {
  FAITH: "Faith",
  FAMILY: "Family",
  AMBITION: "Ambition",
  KINDNESS: "Kindness",
  HONESTY: "Honesty",
  GROWTH: "Growth",
  CREATIVITY: "Creativity",
  FUN: "Fun",
  WELLNESS: "Wellness",
};

export const LIFESTYLE_FIELDS = {
  drinking: { label: "Drinking", options: ["Never", "Socially", "Often"] },
  smoking: { label: "Smoking", options: ["Never", "Sometimes", "Regularly"] },
  workout: { label: "Working out", options: ["Rarely", "Sometimes", "Most days"] },
  children: { label: "Children", options: ["Want someday", "Have kids", "Don't want", "Not sure"] },
  faith: { label: "Faith", options: ["Very important", "Somewhat important", "Not important"] },
} as const;
export type LifestyleKey = keyof typeof LIFESTYLE_FIELDS;

export const PROFILE_PROMPTS: { key: string; prompt: string }[] = [
  { key: "ideal_weekend", prompt: "My ideal weekend looks like…" },
  { key: "talk_for_hours", prompt: "One thing I could talk about for hours…" },
  { key: "green_flag", prompt: "A green flag I appreciate…" },
  { key: "soft_life_obsession", prompt: "My current soft-life obsession…" },
  { key: "bond_over", prompt: "Let's bond over…" },
  { key: "serious_about", prompt: "One thing I'm serious about…" },
  { key: "random_fact", prompt: "A random fact about me…" },
];

export const RELATIONSHIP_STATUSES = {
  DATING: ["NONE", "TALKING", "DATING", "EXCLUSIVE", "IN_A_RELATIONSHIP"],
  FRIENDSHIP: ["NONE", "CLOSE_FRIENDS", "BESTIES"],
} as const;

export const RELATIONSHIP_STATUS_LABEL: Record<string, string> = {
  NONE: "No label",
  TALKING: "Talking",
  DATING: "Dating",
  EXCLUSIVE: "Exclusive",
  IN_A_RELATIONSHIP: "In a relationship",
  CLOSE_FRIENDS: "Close friends",
  BESTIES: "Besties",
};

export const REPORT_REASONS: { value: string; label: string }[] = [
  { value: "SPAM", label: "Spam or fake profile" },
  { value: "SCAM", label: "Scam or asking for money" },
  { value: "HARASSMENT", label: "Harassment or bullying" },
  { value: "HATE", label: "Hate speech" },
  { value: "NUDITY", label: "Sexual content or nudity" },
  { value: "UNDERAGE", label: "May be under 18" },
  { value: "IMPERSONATION", label: "Pretending to be someone else" },
  { value: "VIOLENCE", label: "Threats or violence" },
  { value: "SELF_HARM", label: "Self-harm concern" },
  { value: "OFFLINE_SAFETY", label: "Unsafe behaviour offline" },
  { value: "OTHER", label: "Something else" },
];

/** All 36 states and the Federal Capital Territory (listed as "Abuja"). */
export const NIGERIAN_STATES = [
  "Abia", "Abuja", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River",
  "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano",
  "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun",
  "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara",
] as const;

/** ISO 3166-1 alpha-2 codes. Names come from Intl.DisplayNames, so there is no name list to maintain. */
export const COUNTRY_CODES = (
  "AD AE AF AG AI AL AM AO AR AS AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ " +
  "CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ " +
  "NA NC NE NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ " +
  "UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW"
).split(" ");

export function countryName(code: string): string {
  return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
}

/** Nigeria first (our main audience), then everywhere else alphabetically. */
export function countryOptions(): { code: string; name: string }[] {
  return COUNTRY_CODES.map((code) => ({ code, name: countryName(code) })).sort((a, b) =>
    a.code === "NG" ? -1 : b.code === "NG" ? 1 : a.name.localeCompare(b.name),
  );
}

export const SUPPORTED_COUNTRIES = [
  { code: "NG", name: "Nigeria", dialCode: "+234", currency: "NGN", timezone: "Africa/Lagos" },
  { code: "GH", name: "Ghana", dialCode: "+233", currency: "GHS", timezone: "Africa/Accra" },
  { code: "KE", name: "Kenya", dialCode: "+254", currency: "KES", timezone: "Africa/Nairobi" },
  { code: "ZA", name: "South Africa", dialCode: "+27", currency: "ZAR", timezone: "Africa/Johannesburg" },
  { code: "GB", name: "United Kingdom", dialCode: "+44", currency: "GBP", timezone: "Europe/London" },
  { code: "US", name: "United States", dialCode: "+1", currency: "USD", timezone: "America/New_York" },
] as const;
