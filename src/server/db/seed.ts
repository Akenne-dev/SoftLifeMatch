import type { Intention } from "@/lib/constants";
import { hashPassword } from "@/server/auth/password";
import { computeLoveDna, type LoveDnaAnswer, type LoveDnaQuestion } from "@/server/domain/loveDna";
import { seededRandom } from "@/server/domain/ranking";
import type { Database, Queryable } from "./types";

/**
 * DEMONSTRATION DATA ONLY.
 *
 * Every account created here is fictional and flagged `is_demo = true`; the UI
 * labels them "Demo persona". No persona is marked as photo-verified: badges
 * only appear after a moderator approves a verification in the admin console.
 * Photos are generated artwork (`generated:<seed>`), not pictures of people.
 */

export const DEMO_PASSWORD = "softlife-demo-2026";
export const DEMO_ACCOUNTS = {
  member: "demo@softlifematch.example",
  admin: "admin@softlifematch.example",
  moderator: "moderator@softlifematch.example",
} as const;

type Persona = {
  key: string;
  name: string;
  gender: "WOMAN" | "MAN" | "NON_BINARY";
  pronouns?: string;
  age: number;
  city: string;
  coords: [number, number];
  intentions: Intention[];
  energy: number[];
  dating: boolean;
  friendship: boolean;
  interests: string[];
  values: string[];
  loveLanguages: string[];
  comm: "TEXTER" | "CALLER" | "VOICE_NOTES" | "IN_PERSON" | "MIX";
  activities: string[];
  occupation: string;
  bio: string;
  prompts: [string, string][];
  datingGenders?: string[];
  lifestyle?: Record<string, string>;
};

const C = {
  lagos: [6.52, 3.38] as [number, number],
  lekki: [6.45, 3.47] as [number, number],
  abuja: [9.08, 7.4] as [number, number],
  ph: [4.82, 7.03] as [number, number],
  ibadan: [7.38, 3.95] as [number, number],
  enugu: [6.46, 7.55] as [number, number],
};

const PERSONAS: Persona[] = [
  { key: "amara", name: "Amara", gender: "WOMAN", age: 25, city: "Lagos", coords: C.lekki, intentions: ["SLOW_DATING", "FRIENDSHIP"], energy: [5, 6], dating: true, friendship: true, interests: ["afrobeats", "brunch", "art-galleries", "reading", "photography", "hiking"], values: ["KINDNESS", "GROWTH", "FAMILY"], loveLanguages: ["TIME", "WORDS"], comm: "VOICE_NOTES", activities: ["art", "food", "outdoors"], occupation: "Brand designer", bio: "Designer by day, gallery-hopper by weekend. I take my coffee strong and my conversations deep.", prompts: [["ideal_weekend", "Brunch, a gallery, then a long golden-hour walk."], ["green_flag", "Remembering the small things I mention."]], lifestyle: { drinking: "Socially", smoking: "Never", workout: "Sometimes" } },
  { key: "chidera", name: "Chidera", gender: "MAN", age: 27, city: "Lagos", coords: C.lagos, intentions: ["SERIOUS"], energy: [8, 9], dating: true, friendship: false, interests: ["football", "tech", "jollof-debates", "gym", "podcasts"], values: ["FAITH", "AMBITION", "FAMILY"], loveLanguages: ["SERVICE", "TIME"], comm: "CALLER", activities: ["sports", "networking"], occupation: "Software engineer", bio: "Building products and building a life with intention. Arsenal fan, unfortunately.", prompts: [["serious_about", "Showing up consistently for the people I love."], ["random_fact", "I can cook party jollof for 50 people."]], datingGenders: ["WOMAN"], lifestyle: { drinking: "Never", smoking: "Never", workout: "Most days", faith: "Very important" } },
  { key: "chidi", name: "Chidi", gender: "MAN", age: 29, city: "Abuja", coords: C.abuja, intentions: ["SLOW_DATING", "ACTIVITY_PARTNER"], energy: [5, 6], dating: true, friendship: true, interests: ["hiking", "photography", "coffee", "documentaries", "chess"], values: ["HONESTY", "GROWTH"], loveLanguages: ["TIME"], comm: "MIX", activities: ["outdoors", "art", "travel"], occupation: "Architect", bio: "Weekend hiker, weekday sketcher. Looking for people who like slow mornings and big views.", prompts: [["bond_over", "The best viewpoints in Abuja."], ["talk_for_hours", "Buildings that tell stories."]] },
  { key: "zainab", name: "Zainab", gender: "WOMAN", age: 24, city: "Abuja", coords: C.abuja, intentions: ["FRIENDSHIP", "ACTIVITY_PARTNER"], energy: [], dating: false, friendship: true, interests: ["poetry", "reading", "coffee", "volunteering", "yoga"], values: ["KINDNESS", "FAITH"], loveLanguages: ["WORDS"], comm: "TEXTER", activities: ["study", "food", "culture"], occupation: "Medical student", bio: "New-ish to Abuja and looking for book-club friends and brunch buddies.", prompts: [["soft_life_obsession", "Journaling with a cup of zobo."], ["bond_over", "A poem that wrecked you."]] },
  { key: "kemi", name: "Kemi", gender: "WOMAN", age: 28, city: "Lagos", coords: C.lekki, intentions: ["CASUAL", "UNCERTAIN"], energy: [2, 3], dating: true, friendship: true, interests: ["amapiano", "karaoke", "beach-days", "fashion", "thrifting"], values: ["FUN", "CREATIVITY"], loveLanguages: ["TOUCH", "GIFTS"], comm: "VOICE_NOTES", activities: ["nightlife", "concerts"], occupation: "Stylist", bio: "Life is short, the playlist is long. Here for good vibes and see where it goes.", prompts: [["soft_life_obsession", "Sunday beach days with a speaker."], ["random_fact", "I own 43 pairs of earrings."]] },
  { key: "emeka", name: "Emeka", gender: "MAN", age: 31, city: "Rivers", coords: C.ph, intentions: ["SERIOUS"], energy: [9, 10], dating: true, friendship: false, interests: ["entrepreneurship", "cooking", "road-trips", "gospel", "tennis"], values: ["FAMILY", "FAITH", "AMBITION"], loveLanguages: ["SERVICE"], comm: "CALLER", activities: ["food", "sports"], occupation: "Founder, logistics startup", bio: "Ready to build something lasting. Family-oriented and I make an excellent pepper soup.", prompts: [["serious_about", "Building a home full of laughter."], ["ideal_weekend", "Church, tennis, then cooking for friends."]], datingGenders: ["WOMAN"], lifestyle: { faith: "Very important", children: "Want someday", drinking: "Socially" } },
  { key: "ifeoma", name: "Ifeoma", gender: "WOMAN", age: 27, city: "Enugu", coords: C.enugu, intentions: ["SERIOUS", "SLOW_DATING"], energy: [7, 8], dating: true, friendship: false, interests: ["cooking", "nollywood", "faith", "plants", "reading"], values: ["FAITH", "FAMILY", "HONESTY"], loveLanguages: ["WORDS", "SERVICE"], comm: "CALLER", activities: ["movies", "food"], occupation: "Pharmacist", bio: "Plant mum, Nollywood critic, and a believer in slow, honest love.", prompts: [["green_flag", "Kindness to waiters and strangers."], ["bond_over", "The best Nollywood classic of all time."]], datingGenders: ["MAN"] },
  { key: "femi", name: "Femi", gender: "MAN", age: 26, city: "Oyo", coords: C.ibadan, intentions: ["ACTIVITY_PARTNER", "FRIENDSHIP"], energy: [], dating: false, friendship: true, interests: ["gaming", "anime", "board-games", "tech", "basketball"], values: ["FUN", "GROWTH"], loveLanguages: ["TIME"], comm: "TEXTER", activities: ["gaming", "sports"], occupation: "Data analyst", bio: "Looking for a squad for game nights and pickup basketball. I'll bring the snacks.", prompts: [["bond_over", "Elden Ring boss strategies."], ["random_fact", "I've watched One Piece twice."]] },
  { key: "aisha", name: "Aisha", gender: "WOMAN", age: 30, city: "Lagos", coords: C.lagos, intentions: ["UNCERTAIN", "FRIENDSHIP"], energy: [3, 4], dating: true, friendship: true, interests: ["wine-tasting", "art-galleries", "solo-travel", "yoga", "live-music"], values: ["GROWTH", "CREATIVITY"], loveLanguages: ["TIME"], comm: "MIX", activities: ["travel", "culture", "art"], occupation: "Travel writer", bio: "Twelve countries and counting. Open to friends, adventures, and maybe something more.", prompts: [["talk_for_hours", "The best street food I've had abroad."], ["ideal_weekend", "A spontaneous trip somewhere new."]] },
  { key: "bayo", name: "Bayo", gender: "MAN", age: 25, city: "Lagos", coords: C.lagos, intentions: ["CASUAL"], energy: [1, 2], dating: true, friendship: true, interests: ["amapiano", "dance", "gym", "street-food", "karaoke"], values: ["FUN"], loveLanguages: ["TOUCH"], comm: "VOICE_NOTES", activities: ["nightlife", "fitness"], occupation: "DJ and fitness coach", bio: "Gym in the morning, decks at night. Keeping it light and fun.", prompts: [["soft_life_obsession", "Late-night suya after a set."]] },
  { key: "halima", name: "Halima", gender: "WOMAN", age: 26, city: "Abuja", coords: C.abuja, intentions: ["SERIOUS"], energy: [8, 9], dating: true, friendship: true, interests: ["fashion", "skincare", "cooking", "languages", "faith"], values: ["FAITH", "FAMILY", "KINDNESS"], loveLanguages: ["WORDS", "GIFTS"], comm: "TEXTER", activities: ["culture", "food"], occupation: "Fashion entrepreneur", bio: "Modest fashion designer. Intentional about love, generous with friendship.", prompts: [["serious_about", "My faith and my family."], ["green_flag", "Clear communication."]], datingGenders: ["MAN"] },
  { key: "seun", name: "Seun", gender: "NON_BINARY", pronouns: "they/them", age: 24, city: "Lagos", coords: C.lagos, intentions: ["FRIENDSHIP", "ACTIVITY_PARTNER"], energy: [], dating: false, friendship: true, interests: ["painting", "photography", "thrifting", "live-music", "poetry"], values: ["CREATIVITY", "KINDNESS"], loveLanguages: ["TIME"], comm: "MIX", activities: ["art", "concerts"], occupation: "Illustrator", bio: "Painter, thrifter, gig-goer. Looking for creative friends to make things with.", prompts: [["bond_over", "Thrift finds and gallery openings."]] },
  { key: "ada", name: "Ada", gender: "WOMAN", age: 29, city: "Rivers", coords: C.ph, intentions: ["SLOW_DATING"], energy: [5, 6], dating: true, friendship: true, interests: ["running", "podcasts", "brunch", "documentaries", "plants"], values: ["HONESTY", "WELLNESS"], loveLanguages: ["TIME", "SERVICE"], comm: "CALLER", activities: ["fitness", "food"], occupation: "Product manager", bio: "Morning runner, podcast addict. Taking things slow and steady.", prompts: [["ideal_weekend", "A 10k, a big brunch, then a nap."]] },
  { key: "musa", name: "Musa", gender: "MAN", age: 28, city: "Abuja", coords: C.abuja, intentions: ["SLOW_DATING", "SERIOUS"], energy: [6, 7], dating: true, friendship: true, interests: ["hiking", "camping", "chess", "reading", "coffee"], values: ["HONESTY", "FAMILY", "GROWTH"], loveLanguages: ["TIME"], comm: "IN_PERSON", activities: ["outdoors", "study"], occupation: "Civil engineer", bio: "Quiet, curious and good at chess. I'd love a slow coffee and a long chat.", prompts: [["talk_for_hours", "Books that changed my mind."]] },
  { key: "funmi", name: "Funmi", gender: "WOMAN", age: 23, city: "Oyo", coords: C.ibadan, intentions: ["FRIENDSHIP", "CASUAL"], energy: [2, 3], dating: true, friendship: true, interests: ["dance", "reality-tv", "skincare", "karaoke", "afrobeats"], values: ["FUN", "KINDNESS"], loveLanguages: ["WORDS"], comm: "VOICE_NOTES", activities: ["nightlife", "concerts"], occupation: "Content creator", bio: "Dance videos, reality TV hot takes and karaoke nights. Let's be friends first.", prompts: [["random_fact", "I can do the whole 'Calm Down' choreography."]] },
  { key: "uche", name: "Uche", gender: "MAN", age: 30, city: "Enugu", coords: C.enugu, intentions: ["ACTIVITY_PARTNER", "FRIENDSHIP"], energy: [], dating: false, friendship: true, interests: ["football", "gym", "road-trips", "street-food", "gaming"], values: ["FUN", "FAMILY"], loveLanguages: ["SERVICE"], comm: "TEXTER", activities: ["sports", "fitness", "food"], occupation: "Bank analyst", bio: "Five-a-side every Saturday. Need more players and a gym partner who won't skip leg day.", prompts: [["bond_over", "Champions League nights."]] },
  { key: "temi", name: "Temi", gender: "WOMAN", age: 26, city: "Lagos", coords: C.lagos, intentions: ["SERIOUS", "SLOW_DATING"], energy: [7, 8], dating: true, friendship: true, interests: ["gospel", "volunteering", "cooking", "reading", "brunch"], values: ["FAITH", "KINDNESS", "FAMILY"], loveLanguages: ["SERVICE", "WORDS"], comm: "CALLER", activities: ["food", "culture"], occupation: "Teacher", bio: "Teacher with a big heart and a bigger cookbook collection.", prompts: [["serious_about", "Building a faith-filled home."]] },
  { key: "kunle", name: "Kunle", gender: "MAN", age: 33, city: "Lagos", coords: C.lekki, intentions: ["SLOW_DATING"], energy: [5, 6], dating: true, friendship: false, interests: ["wine-tasting", "live-music", "art-galleries", "tennis", "city-breaks"], values: ["GROWTH", "HONESTY"], loveLanguages: ["TIME", "TOUCH"], comm: "IN_PERSON", activities: ["culture", "concerts"], occupation: "Lawyer", bio: "Jazz nights, gallery openings and an annual tennis rivalry. Let's take it slow.", prompts: [["ideal_weekend", "Live music on Friday, tennis on Saturday."]] },
  { key: "nneka", name: "Nneka", gender: "WOMAN", age: 31, city: "Abuja", coords: C.abuja, intentions: ["UNCERTAIN"], energy: [4, 5], dating: true, friendship: true, interests: ["pets", "plants", "documentaries", "yoga", "coffee"], values: ["WELLNESS", "KINDNESS"], loveLanguages: ["TIME"], comm: "MIX", activities: ["outdoors", "study"], occupation: "Veterinarian", bio: "Dog mum to Biscuit. Figuring things out and enjoying the journey.", prompts: [["random_fact", "I have rescued 11 dogs."]] },
  { key: "damilola", name: "Damilola", gender: "MAN", age: 24, city: "Lagos", coords: C.lagos, intentions: ["CASUAL", "FRIENDSHIP"], energy: [2, 3], dating: true, friendship: true, interests: ["gaming", "basketball", "amapiano", "fashion", "anime"], values: ["FUN"], loveLanguages: ["GIFTS"], comm: "TEXTER", activities: ["gaming", "sports", "nightlife"], occupation: "Sneaker reseller", bio: "Sneakers, hoops and late-night FIFA. Keeping it fun.", prompts: [["bond_over", "The best Jordans of all time."]] },
  { key: "ope", name: "Ope", gender: "WOMAN", age: 27, city: "Lagos", coords: C.lekki, intentions: ["ACTIVITY_PARTNER"], energy: [], dating: false, friendship: true, interests: ["running", "hiking", "beach-days", "photography", "road-trips"], values: ["WELLNESS", "GROWTH"], loveLanguages: ["TIME"], comm: "VOICE_NOTES", activities: ["fitness", "outdoors", "travel"], occupation: "Physiotherapist", bio: "Run club organiser. Every Saturday, 6:30am, Lekki. Come through!", prompts: [["soft_life_obsession", "Post-run smoothies."]] },
  { key: "yusuf", name: "Yusuf", gender: "MAN", age: 29, city: "Abuja", coords: C.abuja, intentions: ["SERIOUS"], energy: [9], dating: true, friendship: false, interests: ["faith", "entrepreneurship", "football", "cooking", "reading"], values: ["FAITH", "FAMILY", "AMBITION"], loveLanguages: ["SERVICE"], comm: "CALLER", activities: ["sports", "networking"], occupation: "Agritech founder", bio: "Faith, family and farms. Looking for a partner to build with.", prompts: [["serious_about", "Marriage, when it's right."]], datingGenders: ["WOMAN"] },
  { key: "ebuka", name: "Ebuka", gender: "MAN", age: 27, city: "Lagos", coords: C.lagos, intentions: ["SLOW_DATING", "FRIENDSHIP"], energy: [5, 6], dating: true, friendship: true, interests: ["live-music", "rnb", "photography", "coffee", "city-breaks", "afrobeats"], values: ["KINDNESS", "CREATIVITY", "HONESTY"], loveLanguages: ["WORDS", "TIME"], comm: "VOICE_NOTES", activities: ["concerts", "art", "food"], occupation: "Music producer", bio: "I make beats and bad puns. Let's find the best live music in Lagos together.", prompts: [["talk_for_hours", "Why 2000s R&B was peak music."], ["green_flag", "Sending songs that made you think of someone."]] },
  { key: "simi", name: "Simi", gender: "WOMAN", age: 25, city: "Lagos", coords: C.lekki, intentions: ["CASUAL", "SLOW_DATING"], energy: [3, 4, 5], dating: true, friendship: true, interests: ["brunch", "beach-days", "fashion", "afrobeats", "podcasts"], values: ["FUN", "GROWTH"], loveLanguages: ["WORDS", "GIFTS"], comm: "VOICE_NOTES", activities: ["food", "nightlife"], occupation: "Marketing lead", bio: "Brunch enthusiast and podcast host-in-training. Open to seeing where things go.", prompts: [["ideal_weekend", "Bottomless brunch, beach, then dinner with the girls."]] },
];

const SPAM_PERSONA = {
  key: "kenny",
  name: "Kenny Profits",
  bio: "Make 300% weekly returns!! DM me for my investment plan. Bitcoin only.",
};

function dobForAge(age: number, rand: () => number): string {
  const now = new Date();
  const year = now.getUTCFullYear() - age - 1;
  const month = 1 + Math.floor(rand() * 12);
  const day = 1 + Math.floor(rand() * 27);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function daysFromNow(days: number, hour = 12): string {
  const d = new Date(Date.now() + days * 86_400_000);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
}

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

async function createAccount(
  q: Queryable,
  input: {
    email: string;
    passwordHash: string | null;
    dob: string;
    role?: "USER" | "MODERATOR" | "ADMIN";
    isDemo: boolean;
    emailVerified?: boolean;
  },
): Promise<string> {
  const row = await q.one<{ id: string }>(
    `insert into auth.users (email, encrypted_password, email_confirmed_at) values ($1, $2, $3) returning id`,
    [input.email, input.passwordHash, input.emailVerified ? new Date().toISOString() : null],
  );
  const id = row!.id;
  await q.query(
    `insert into public.users (id, email, date_of_birth, role, is_demo, email_verified_at, onboarding_completed_at, last_active_at)
     values ($1, $2, $3, $4, $5, $6, now(), now() - (random() * interval '2 days'))`,
    [id, input.email, input.dob, input.role ?? "USER", input.isDemo, input.emailVerified ? new Date().toISOString() : null],
  );
  await q.query(`insert into public.referrals (referrer_id, code) values ($1, $2)`, [
    id,
    `SLM${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`,
  ]);
  return id;
}

async function createProfile(q: Queryable, userId: string, p: Persona, interestIds: Map<string, string>) {
  await q.query(
    `insert into public.profiles (user_id, display_name, bio, gender, pronouns, city, country_code, approx_lat, approx_lng,
       occupation, energy_levels, dating_enabled, friendship_enabled, current_mode, communication_style, love_languages,
       core_values, favourite_activities, lifestyle)
     values ($1,$2,$3,$4,$5,$6,'NG',$7,$8,$9,$10::smallint[],$11,$12,$13,$14,$15::text[],$16::text[],$17::text[],$18::jsonb)`,
    [
      userId, p.name, p.bio, p.gender, p.pronouns ?? null, p.city, p.coords[0], p.coords[1], p.occupation, p.energy,
      p.dating, p.friendship, p.dating && p.friendship ? "COMBINED" : p.dating ? "DATING" : "FRIENDSHIP", p.comm,
      p.loveLanguages, p.values, p.activities, JSON.stringify(p.lifestyle ?? {}),
    ],
  );
  for (const i of p.intentions) {
    await q.query(`insert into public.dating_intentions (user_id, intention) values ($1, $2)`, [userId, i]);
  }
  for (const slug of p.interests) {
    const id = interestIds.get(slug);
    if (id) await q.query(`insert into public.user_interests (user_id, interest_id) values ($1, $2)`, [userId, id]);
  }
  for (const [idx, [key, answer]] of p.prompts.entries()) {
    await q.query(`insert into public.profile_prompts (user_id, prompt_key, answer, position) values ($1,$2,$3,$4)`, [
      userId, key, answer, idx,
    ]);
  }
  await q.query(
    `insert into public.profile_photos (user_id, storage_path, position, moderation_status) values ($1, $2, 0, 'APPROVED'), ($1, $3, 1, 'APPROVED')`,
    [userId, `generated:${p.key}-1`, `generated:${p.key}-2`],
  );
  await q.query(
    `update public.user_preferences set discoverable = $3, genders = $4::text[], min_age = 21, max_age = 40
     where user_id = $1 and mode = $2`,
    [userId, "DATING", p.dating, p.datingGenders ?? []],
  );
  await q.query(`update public.user_preferences set discoverable = $3 where user_id = $1 and mode = $2`, [
    userId, "FRIENDSHIP", p.friendship,
  ]);
}

async function createLoveDna(q: Queryable, userId: string, key: string, questions: LoveDnaQuestion[]) {
  const rand = seededRandom(`dna:${key}`);
  const answers = new Map<string, LoveDnaAnswer>();
  for (const question of questions) {
    let answer: LoveDnaAnswer;
    if (question.kind === "SCALE") answer = { scale: 1 + Math.floor(rand() * 5) };
    else if ("choices" in question.options) {
      const choices = question.options.choices;
      if (question.kind === "MULTI") {
        const shuffled = [...choices].sort(() => rand() - 0.5);
        answer = { values: shuffled.slice(0, question.options.max ?? 2).map((c) => c.value) };
      } else answer = { value: choices[Math.floor(rand() * choices.length)].value };
    } else continue;
    answers.set(question.id, answer);
    await q.query(`insert into public.love_dna_answers (user_id, question_id, answer) values ($1, $2, $3::jsonb)`, [
      userId, question.id, JSON.stringify(answer),
    ]);
  }
  const result = computeLoveDna(questions, answers);
  await q.query(
    `insert into public.love_dna_results (user_id, archetype, dimensions, love_languages, communication_style, summary, share_slug)
     values ($1, $2, $3::jsonb, $4::text[], $5, $6, $7)`,
    [userId, result.archetype, JSON.stringify(result.dimensions), result.loveLanguages, result.communicationStyle, result.summary, `${key}-${userId.slice(0, 6)}`],
  );
}

export async function ensureDemoSeed(db: Database, opts: { log?: (m: string) => void } = {}): Promise<boolean> {
  const log = opts.log ?? (() => undefined);
  const existing = await db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.users where is_demo`));
  if ((existing?.n ?? 0) > 0) return false;

  log("Seeding demonstration data (fictional personas, clearly labelled in the UI)…");
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const rand = seededRandom("softlife-seed");

  const ids = await db.asService(async (q) => {
    const interestIds = new Map(
      (await q.query<{ id: string; slug: string }>(`select id, slug from public.interests`)).map((r) => [r.slug, r.id]),
    );
    const questionRows = await q.query<{ id: string; key: string; kind: LoveDnaQuestion["kind"]; options: LoveDnaQuestion["options"] }>(
      `select id, key, kind, options from public.love_dna_questions where active order by position`,
    );
    const questions: LoveDnaQuestion[] = questionRows.map((r) => ({ id: r.id, key: r.key, kind: r.kind, options: r.options }));

    const byKey = new Map<string, string>();

    // The member account visitors can sign in with.
    const tolu: Persona = {
      key: "tolu", name: "Tolu", gender: "WOMAN", age: 26, city: "Lagos", coords: C.lagos,
      intentions: ["SLOW_DATING", "FRIENDSHIP", "ACTIVITY_PARTNER"], energy: [5, 6], dating: true, friendship: true,
      interests: ["afrobeats", "brunch", "hiking", "photography", "reading", "live-music", "cooking"],
      values: ["KINDNESS", "GROWTH", "HONESTY"], loveLanguages: ["TIME", "WORDS"], comm: "VOICE_NOTES",
      activities: ["food", "outdoors", "art", "concerts"], occupation: "UX researcher",
      bio: "Curious about people, obsessed with good food and golden-hour photos. Here for friends, adventures and maybe my person.",
      prompts: [["ideal_weekend", "Saturday run, Sunday brunch, and a new restaurant in between."], ["bond_over", "Afrobeats deep cuts and film cameras."]],
      lifestyle: { drinking: "Socially", smoking: "Never", workout: "Sometimes" },
    };
    const toluId = await createAccount(q, { email: DEMO_ACCOUNTS.member, passwordHash, dob: dobForAge(26, rand), isDemo: true, emailVerified: true });
    await createProfile(q, toluId, tolu, interestIds);
    await createLoveDna(q, toluId, "tolu", questions);
    byKey.set("tolu", toluId);

    for (const p of PERSONAS) {
      const id = await createAccount(q, { email: `${p.key}@demo.softlifematch.example`, passwordHash: null, dob: dobForAge(p.age, rand), isDemo: true, emailVerified: true });
      await createProfile(q, id, p, interestIds);
      if (rand() > 0.2) await createLoveDna(q, id, p.key, questions);
      byKey.set(p.key, id);
    }

    // A deliberately spammy fictional account so the moderation queue has real work.
    const kennyId = await createAccount(q, { email: "kenny@demo.softlifematch.example", passwordHash: null, dob: dobForAge(32, rand), isDemo: true });
    await q.query(
      `insert into public.profiles (user_id, display_name, bio, gender, city, country_code, dating_enabled, friendship_enabled, current_mode)
       values ($1, $2, $3, 'MAN', 'Lagos', 'NG', true, true, 'COMBINED')`,
      [kennyId, SPAM_PERSONA.name, SPAM_PERSONA.bio],
    );
    byKey.set("kenny", kennyId);

    // Staff accounts (not discoverable).
    for (const [email, role, name] of [
      [DEMO_ACCOUNTS.admin, "ADMIN", "Admin (demo)"],
      [DEMO_ACCOUNTS.moderator, "MODERATOR", "Moderator (demo)"],
    ] as const) {
      const id = await createAccount(q, { email, passwordHash, dob: dobForAge(34, rand), role, isDemo: true, emailVerified: true });
      await q.query(
        `insert into public.profiles (user_id, display_name, city, country_code, dating_enabled, friendship_enabled) values ($1, $2, 'Lagos', 'NG', false, false)`,
        [id, name],
      );
      await q.query(`update public.user_preferences set discoverable = false where user_id = $1`, [id]);
      byKey.set(role.toLowerCase(), id);
    }

    // Vibe Check history for personas (last few days).
    const vibeIds = (await q.query<{ id: string }>(`select id from public.vibe_questions order by key`)).map((r) => r.id);
    for (const [key, id] of byKey) {
      if (["admin", "moderator", "kenny", "tolu"].includes(key)) continue;
      for (let d = 1; d <= 4; d++) {
        const qid = vibeIds[Math.floor(rand() * vibeIds.length)];
        await q.query(
          `insert into public.vibe_answers (user_id, question_id, choice, answered_on) values ($1, $2, $3, current_date - $4::int) on conflict do nothing`,
          [id, qid, rand() > 0.5 ? "A" : "B", d],
        );
      }
    }

    // Communities.
    const communityIds = (await q.query<{ id: string; slug: string }>(`select id, slug from public.communities`)).map((r) => r);
    for (const [key, id] of byKey) {
      if (["admin", "moderator", "kenny"].includes(key)) continue;
      for (const c of communityIds) if (rand() > 0.7) await q.query(`insert into public.community_members (community_id, user_id) values ($1, $2) on conflict do nothing`, [c.id, id]);
    }

    return Object.fromEntries(byKey) as Record<string, string>;
  });

  // Likes and matches go through record_like() as each person, exactly like real users.
  const like = (from: string, to: string, mode: "DATING" | "FRIENDSHIP", comment?: string) =>
    db.asUser(ids[from], (q) => q.query(`select * from public.record_like($1, $2, $3, '{}'::jsonb)`, [ids[to], mode, comment ?? null]));

  await like("amara", "tolu", "DATING", "Your golden-hour photos are unreal.");
  await like("tolu", "amara", "DATING");
  await like("ebuka", "tolu", "DATING");
  await like("tolu", "ebuka", "DATING");
  await like("zainab", "tolu", "FRIENDSHIP");
  await like("tolu", "zainab", "FRIENDSHIP");
  await like("ope", "tolu", "FRIENDSHIP");
  await like("tolu", "ope", "FRIENDSHIP");
  // Pending likes for the member to discover in "Likes you".
  await like("chidera", "tolu", "DATING", "Party jollof or home jollof? Choose wisely.");
  await like("kunle", "tolu", "DATING");
  await like("femi", "tolu", "FRIENDSHIP", "Game night crew needs you.");
  await like("simi", "tolu", "DATING");
  // Persona-to-persona connections so group features have context.
  await like("kemi", "aisha", "FRIENDSHIP");
  await like("aisha", "kemi", "FRIENDSHIP");
  await like("damilola", "bayo", "FRIENDSHIP");
  await like("bayo", "damilola", "FRIENDSHIP");

  await db.asService(async (q) => {
    const matchFor = async (a: string, b: string, mode: string) =>
      q.one<{ id: string; conversation_id: string }>(
        `select id, conversation_id from public.matches where user_a = least($1::uuid, $2::uuid) and user_b = greatest($1::uuid, $2::uuid) and mode = $3`,
        [ids[a], ids[b], mode],
      );

    const amara = await matchFor("tolu", "amara", "DATING");
    const zainab = await matchFor("tolu", "zainab", "FRIENDSHIP");
    const msgs: [string, string, string, number][] = [
      ["amara", "Hi Tolu! Your golden-hour photos are unreal. Film or digital?", "DATING", 3 * 1440],
      ["tolu", "Thank you! Mostly film, an old Canon AE-1. Do you shoot too?", "DATING", 3 * 1440 - 30],
      ["amara", "Digital, but I've been wanting to try film. Maybe you could teach me?", "DATING", 2 * 1440],
      ["tolu", "Deal. There's a photo walk on Lagos Island soon, you should come.", "DATING", 2 * 1440 - 15],
      ["amara", "I'd love that. Also we did the Would You Rather challenge and you picked 'chef' over 'driver'. Respect.", "DATING", 600],
      ["tolu", "Lagos traffic is temporary, good food is forever.", "DATING", 590],
    ];
    for (const [from, body, , ago] of msgs) {
      await q.query(`insert into public.messages (conversation_id, sender_id, body, created_at) values ($1, $2, $3, $4)`, [
        amara!.conversation_id, ids[from], body, minutesAgo(ago),
      ]);
    }
    await q.query(`update public.conversation_members set last_read_at = $2 where conversation_id = $1 and user_id = $3`, [
      amara!.conversation_id, minutesAgo(595), ids.tolu,
    ]);
    for (const [from, body, ago] of [
      ["zainab", "Hey! Saw you're into reading too. Current book?", 1500],
      ["tolu", "Just finished 'Stay With Me' by Ayọ̀bámi Adébáyọ̀. You?", 1480],
      ["zainab", "Ooh, I loved that one. We're starting a small book club in Abuja, want me to add you to the virtual sessions?", 120],
    ] as [string, string, number][]) {
      await q.query(`insert into public.messages (conversation_id, sender_id, body, created_at) values ($1, $2, $3, $4)`, [
        zainab!.conversation_id, ids[from], body, minutesAgo(ago),
      ]);
    }

    for (const key of ["FIRST_MESSAGE", "BOTH_CHATTING", "FIRST_CHALLENGE", "CONSISTENT_CONVERSATIONS"]) {
      await q.query(`insert into public.connection_milestones (match_id, key, kind, achieved_at) values ($1, $2, 'SYSTEM', now()) on conflict do nothing`, [amara!.id, key]);
    }
    await q.query(`update public.connection_progress set stage = 4 where match_id = $1`, [amara!.id]);
    for (const key of ["FIRST_MESSAGE", "BOTH_CHATTING"]) {
      await q.query(`insert into public.connection_milestones (match_id, key, kind, achieved_at) values ($1, $2, 'SYSTEM', now()) on conflict do nothing`, [zainab!.id, key]);
    }
    await q.query(`update public.connection_progress set stage = 2 where match_id = $1`, [zainab!.id]);

    // A completed challenge run with Amara.
    const wyr = await q.one<{ id: string }>(`select id from public.challenges where slug = 'would-you-rather'`);
    const run = await q.one<{ id: string }>(
      `insert into public.challenge_runs (challenge_id, match_id, started_by, completed_at) values ($1, $2, $3, now()) returning id`,
      [wyr!.id, amara!.id, ids.amara],
    );
    for (const [who, answers] of [
      ["amara", [{ key: "w1", answer: "Travel the world" }, { key: "w2", answer: "Driver" }, { key: "w3", answer: "Relive the best" }]],
      ["tolu", [{ key: "w1", answer: "Travel the world" }, { key: "w2", answer: "Chef" }, { key: "w3", answer: "Relive the best" }]],
    ] as const) {
      await q.query(`insert into public.challenge_participants (run_id, user_id, answers, completed_at) values ($1, $2, $3::jsonb, now())`, [
        run!.id, ids[who], JSON.stringify(answers),
      ]);
    }

    // Activities hosted by personas (and one by the member).
    const cat = new Map((await q.query<{ id: string; slug: string }>(`select id, slug from public.activity_categories`)).map((r) => [r.slug, r.id]));
    const activities: { host: string; cat: string; title: string; desc: string; days: number; hour: number; area: string; city: string; max: number; intention: string; guests: string[]; pending?: string[] }[] = [
      { host: "ope", cat: "fitness", title: "Saturday 5k at Lekki Linear Park", desc: "Easy-paced 5k for all levels, followed by smoothies. We regroup at every kilometre so nobody runs alone.", days: 3, hour: 6, area: "Lekki Phase 1", city: "Lagos", max: 15, intention: "FRIENDSHIP", guests: ["tolu", "ada", "simi"] },
      { host: "chidi", cat: "outdoors", title: "Sunset hike near Aso Rock", desc: "A moderate two-hour trail with a sunset view at the top. Bring water and good shoes.", days: 4, hour: 16, area: "Asokoro", city: "Abuja", max: 8, intention: "OPEN", guests: ["musa", "nneka"] },
      { host: "ebuka", cat: "food", title: "Suya crawl in Yaba", desc: "Three of the best suya spots in Yaba, rated by a very serious panel (us). Vegetarian options exist, promise.", days: 5, hour: 19, area: "Yaba", city: "Lagos", max: 6, intention: "OPEN", guests: ["damilola"] },
      { host: "kemi", cat: "concerts", title: "Amapiano listening party", desc: "A chilled rooftop listening session with a local DJ. Come for the music, stay for the people.", days: 6, hour: 20, area: "Victoria Island", city: "Lagos", max: 20, intention: "OPEN", guests: ["bayo", "funmi", "simi"] },
      { host: "femi", cat: "gaming", title: "Board game night: Catan & co.", desc: "Beginner-friendly board game night. I'll teach every game. Snacks provided.", days: 2, hour: 18, area: "Bodija", city: "Oyo", max: 8, intention: "FRIENDSHIP", guests: ["funmi"] },
      { host: "seun", cat: "art", title: "Paint & sip for absolute beginners", desc: "No experience needed. Canvases and paints provided; drinks are zobo and chapman.", days: 7, hour: 15, area: "Surulere", city: "Lagos", max: 10, intention: "FRIENDSHIP", guests: ["amara"] },
      { host: "chidera", cat: "networking", title: "Founders & builders coffee", desc: "A relaxed coffee for people building products in Lagos. Share what you're working on and meet collaborators.", days: 9, hour: 10, area: "Yaba", city: "Lagos", max: 12, intention: "FRIENDSHIP", guests: [] },
      { host: "ifeoma", cat: "movies", title: "Nollywood classics movie night", desc: "Throwback Nollywood classics on a big screen, with popcorn and running commentary.", days: 8, hour: 18, area: "Independence Layout", city: "Enugu", max: 10, intention: "OPEN", guests: [] },
      { host: "aisha", cat: "travel", title: "Day trip to Erin Ijesha waterfalls", desc: "We'll share a bus from Lagos, hike to the waterfalls and be back by night. Costs split equally.", days: 12, hour: 5, area: "Departing Ojota", city: "Lagos", max: 12, intention: "OPEN", guests: ["kemi", "ope"] },
      { host: "zainab", cat: "food", title: "Speed-friending brunch", desc: "Rotating tables, conversation cards and pancakes. A gentle way to meet new friends.", days: 10, hour: 11, area: "Wuse 2", city: "Abuja", max: 16, intention: "FRIENDSHIP", guests: ["halima", "nneka"] },
      { host: "tolu", cat: "art", title: "Film photo walk on Lagos Island", desc: "A slow walk through the old streets of Lagos Island with film cameras. Bring any camera, phones welcome.", days: 11, hour: 9, area: "Lagos Island", city: "Lagos", max: 8, intention: "FRIENDSHIP", guests: ["amara"], pending: ["seun", "funmi"] },
    ];
    for (const a of activities) {
      const conv = await q.one<{ id: string }>(`insert into public.conversations (kind, title) values ('ACTIVITY', $1) returning id`, [a.title]);
      const row = await q.one<{ id: string }>(
        `insert into public.activities (host_id, category_id, title, description, starts_at, ends_at, area_label, city, max_participants, intention, conversation_id)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
        [ids[a.host], cat.get(a.cat), a.title, a.desc, daysFromNow(a.days, a.hour), daysFromNow(a.days, a.hour + 3), a.area, a.city, a.max, a.intention, conv!.id],
      );
      await q.query(`update public.conversations set activity_id = $1 where id = $2`, [row!.id, conv!.id]);
      await q.query(`insert into public.activity_participants (activity_id, user_id, role) values ($1, $2, 'HOST')`, [row!.id, ids[a.host]]);
      await q.query(`insert into public.conversation_members (conversation_id, user_id) values ($1, $2)`, [conv!.id, ids[a.host]]);
      for (const g of a.guests) {
        await q.query(`insert into public.activity_requests (activity_id, user_id, status, decided_at) values ($1, $2, 'APPROVED', now())`, [row!.id, ids[g]]);
        await q.query(`insert into public.activity_participants (activity_id, user_id, role) values ($1, $2, 'GUEST')`, [row!.id, ids[g]]);
        await q.query(`insert into public.conversation_members (conversation_id, user_id) values ($1, $2)`, [conv!.id, ids[g]]);
      }
      for (const p of a.pending ?? []) {
        await q.query(`insert into public.activity_requests (activity_id, user_id, message) values ($1, $2, $3)`, [row!.id, ids[p], "Would love to join! I'll bring my camera."]);
      }
      await q.query(`insert into public.messages (conversation_id, sender_id, kind, body) values ($1, $2, 'SYSTEM', $3)`, [
        conv!.id, ids[a.host], "Group chat created. Say hi and agree on a meeting point together.",
      ]);
    }
    const runActivity = await q.one<{ id: string }>(`select id from public.activities where title like 'Saturday 5k%'`);
    const ope = await matchFor("tolu", "ope", "FRIENDSHIP");
    await q.query(`insert into public.connection_milestones (match_id, key, kind, achieved_at) values ($1, 'SHARED_ACTIVITY', 'SYSTEM', now()) on conflict do nothing`, [ope!.id]);
    void runActivity;

    // Moments.
    const moments: { author: string; kind: string; body: string; poll?: string[]; hoursAgo: number; visibility?: string }[] = [
      { author: "ope", kind: "TEXT", body: "Run club hit 30 people last Saturday! Beginners are always welcome, we never leave anyone behind.", hoursAgo: 3 },
      { author: "aisha", kind: "POLL", body: "Best weekend getaway from Lagos?", poll: ["Erin Ijesha", "Badagry", "Abeokuta (Olumo Rock)", "Ibadan food tour"], hoursAgo: 5 },
      { author: "ebuka", kind: "QUESTION", body: "What song instantly puts you in a good mood? I'm building a playlist for the suya crawl.", hoursAgo: 8 },
      { author: "amara", kind: "TEXT", body: "Spent the afternoon at a gallery in Ikoyi and now I want to paint everything. Who's coming to Seun's paint & sip?", hoursAgo: 12 },
      { author: "femi", kind: "TEXT", body: "Board game night was chaos in the best way. Someone traded 6 sheep for a single brick. Iconic.", hoursAgo: 20 },
      { author: "kemi", kind: "POLL", body: "Amapiano or Afrobeats for the rooftop party?", poll: ["Amapiano all night", "Afrobeats classics", "A bit of both"], hoursAgo: 26 },
      { author: "zainab", kind: "TEXT", body: "Our first book club meet-up was so warm. Next month we're reading 'Freshwater'. Join us!", hoursAgo: 30 },
      { author: "chidi", kind: "TEXT", body: "Sunset from the trail yesterday. Some views make the climb completely worth it.", hoursAgo: 40 },
      { author: "temi", kind: "QUESTION", body: "Small act of kindness that made your week?", hoursAgo: 52 },
      { author: "seun", kind: "TEXT", body: "Thrifted a vintage denim jacket for ₦3,000. The Yaba market never misses.", hoursAgo: 60 },
      { author: "musa", kind: "TEXT", body: "Looking for a chess partner in Abuja. Coffee's on whoever loses.", hoursAgo: 70 },
      { author: "simi", kind: "TEXT", body: "New podcast episode idea: 'Lagos brunch spots ranked by vibes, not food'. Thoughts?", hoursAgo: 80 },
    ];
    const momentIds: string[] = [];
    for (const m of moments) {
      const row = await q.one<{ id: string }>(
        `insert into public.moments (author_id, kind, body, poll_options, visibility, created_at) values ($1, $2, $3, $4::jsonb, $5, $6) returning id`,
        [ids[m.author], m.kind, m.body, m.poll ? JSON.stringify(m.poll) : null, m.visibility ?? "PUBLIC", minutesAgo(m.hoursAgo * 60)],
      );
      momentIds.push(row!.id);
    }
    const reactors = ["amara", "tolu", "ebuka", "zainab", "ope", "kemi", "chidi", "simi", "femi", "temi"];
    const reactions = ["LOVE", "FIRE", "LAUGH", "WOW", "HUG"];
    for (const id of momentIds) {
      for (const r of reactors) {
        if (rand() > 0.55) await q.query(`insert into public.moment_reactions (moment_id, user_id, reaction) values ($1, $2, $3) on conflict do nothing`, [id, ids[r], reactions[Math.floor(rand() * reactions.length)]]);
      }
    }
    const comments: [number, string, string][] = [
      [0, "amara", "Coming this Saturday!"],
      [0, "simi", "Do you have a slower pace group? Asking for me."],
      [2, "kemi", "'Love Nwantiti' and I won't be taking questions."],
      [2, "tolu", "Anything by Asa. Instant serotonin."],
      [4, "funmi", "The sheep trade was me and I stand by it."],
      [8, "zainab", "A stranger paid for my bus fare when my card failed."],
    ];
    for (const [idx, who, body] of comments) {
      await q.query(`insert into public.moment_comments (moment_id, author_id, body) values ($1, $2, $3)`, [momentIds[idx], ids[who], body]);
    }
    for (const r of reactors) {
      if (rand() > 0.4) await q.query(`insert into public.moment_poll_votes (moment_id, user_id, option_index) values ($1, $2, $3) on conflict do nothing`, [momentIds[1], ids[r], Math.floor(rand() * 4)]);
    }

    // Spam moment + reports so moderators have a realistic queue.
    const spamMoment = await q.one<{ id: string }>(
      `insert into public.moments (author_id, kind, body, visibility) values ($1, 'TEXT', $2, 'PUBLIC') returning id`,
      [ids.kenny, "Guaranteed 300% returns in 7 days! Send BTC to start. DM me now!!!"],
    );
    await q.query(
      `insert into public.reports (reporter_id, target_user_id, target_kind, target_id, reason, details) values
        ($1, $3, 'USER', $3, 'SCAM', 'Profile is advertising an investment scheme and asking for crypto.'),
        ($2, $3, 'MOMENT', $4, 'SCAM', 'Asking people to send bitcoin.'),
        ($5, $3, 'MOMENT', $4, 'SPAM', null)`,
      [ids.kemi, ids.amara, ids.kenny, spamMoment!.id, ids.chidi],
    );

    // A pending photo verification for the moderation console.
    await q.query(
      `insert into public.verification_records (user_id, kind, status, evidence_path, pose_hint) values ($1, 'PHOTO', 'PENDING', 'generated:ebuka-selfie', 'Hold up two fingers next to your face')`,
      [ids.ebuka],
    );

    // Gifts: the member's weekly allowance is claimable; Amara already sent a rose.
    const rose = await q.one<{ id: string }>(`select id from public.gifts where slug = 'rose'`);
    await q.query(`insert into public.gift_inventory (user_id, gift_id, quantity) values ($1, $2, 3)`, [ids.amara, rose!.id]);

    // Chemistry: a few personas waiting so a session can start immediately.
    for (const k of ["kunle", "nneka", "musa", "simi"]) {
      await q.query(`insert into public.chemistry_queue (user_id, joined_at) values ($1, now() - interval '10 minutes')`, [ids[k]]);
    }

    // Double-date groups available to discover.
    for (const [name, bio, a, b, city] of [
      ["Wine & Wahala", "Two travel-loving friends who want a fun double date with good food.", "aisha", "kemi", "Lagos"],
      ["The Hype Duo", "Hoops, sneakers and great company. Looking for another pair to hang with.", "damilola", "bayo", "Lagos"],
    ] as const) {
      const g = await q.one<{ id: string }>(
        `insert into public.double_date_groups (name, bio, city, created_by, status) values ($1, $2, $3, $4, 'ACTIVE') returning id`,
        [name, bio, city, ids[a]],
      );
      await q.query(`insert into public.double_date_members (group_id, user_id, status) values ($1, $2, 'ACCEPTED'), ($1, $3, 'ACCEPTED')`, [g!.id, ids[a], ids[b]]);
    }
  });

  // Amara's rose goes through the real, transaction-safe send_gift() function.
  await db.asUser(ids.amara, async (q) => {
    const rose = await q.one<{ id: string }>(`select id from public.gifts where slug = 'rose'`);
    await q.query(`select public.send_gift($1, $2, $3, $4)`, [ids.tolu, rose!.id, "For the best photo-walk guide in Lagos.", "seed-amara-rose-0001"]);
  });

  log(`Seeded ${PERSONAS.length + 1} demo personas, staff accounts, activities, moments and conversations.`);
  return true;
}
