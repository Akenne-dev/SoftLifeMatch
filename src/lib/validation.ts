import { z } from "zod";
import { COMMUNICATION_STYLES, GENDERS, INTENTIONS, MAX_ENERGY_LEVELS, REPORT_REASONS } from "./constants";
import { capitaliseFirst } from "./text";

/**
 * Input validation shared by the forms (React Hook Form + zodResolver) and the
 * GraphQL resolvers, so the browser and the server apply identical rules. The
 * server always re-validates: client checks are for convenience only.
 */

export const MIN_AGE = 18;

export function ageFromDob(dob: string, now = new Date()): number {
  const [y, m, d] = dob.split("-").map(Number);
  let age = now.getUTCFullYear() - y;
  const beforeBirthday = now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d);
  if (beforeBirthday) age--;
  return age;
}

const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(128, "Use at most 128 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const dateOfBirthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD")
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), "Enter a real date")
  .refine((v) => ageFromDob(v) >= MIN_AGE, "SoftLifeMatch is for adults aged 18 and over")
  .refine((v) => ageFromDob(v) <= 100, "Please check your date of birth");

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Tell us what to call you")
  .max(40, "Keep it under 40 characters")
  .regex(/^[\p{L}\p{M}\p{Extended_Pictographic}‍️\u{1F3FB}-\u{1F3FF}' .-]+$/u, "Use letters, emojis, spaces, apostrophes or hyphens")
  .transform(capitaliseFirst);

export const registerSchema = z.object({
  email,
  password: passwordSchema,
  displayName: displayNameSchema,
  dateOfBirth: dateOfBirthSchema,
  // null: the API receives null when the optional field is left empty.
  referralCode: z.string().trim().max(24).nullish(),
  acceptTerms: z.literal(true, { error: "Please accept the terms and community guidelines" }),
});
export type RegisterValues = z.infer<typeof registerSchema>;

/** The sign-up form also asks for the password twice. Only the first is sent to the server. */
export const signupFormSchema = registerSchema
  .extend({ confirmPassword: z.string().min(1, "Type your password again") })
  .refine((v) => v.password === v.confirmPassword, { message: "The passwords don't match", path: ["confirmPassword"], when: () => true });
export type SignupFormValues = z.infer<typeof signupFormSchema>;

/** Google already confirmed the email, so only the remaining details are asked for. */
export const googleSignupSchema = registerSchema.pick({ displayName: true, dateOfBirth: true, referralCode: true, acceptTerms: true });
export type GoogleSignupValues = z.infer<typeof googleSignupSchema>;

export const communitySchema = z.object({
  name: z.string().trim().min(3, "Give it a name of at least 3 characters").max(60, "Keep the name under 60 characters").transform(capitaliseFirst),
  description: z.string().trim().min(10, "Describe it in at least 10 characters").max(500, "Keep it under 500 characters").transform(capitaliseFirst),
  city: z.string().trim().max(80).nullish(),
  categoryId: z.string().nullish(),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(128),
  /** Only needed when two-factor sign-in is on: the six-digit code, or a recovery code. */
  twoFactorCode: z.string().trim().max(32).optional(),
});
export type LoginValues = z.infer<typeof loginSchema>;

/** E.164 phone numbers. Nigerian local formats (080…, 81…) are normalised to +234. */
export function normalisePhone(raw: string, defaultCountryDial = "+234"): string | null {
  const cleaned = raw.replace(/[\s()-]/g, "");
  let candidate: string;
  if (cleaned.startsWith("+")) candidate = cleaned;
  else if (cleaned.startsWith("00")) candidate = `+${cleaned.slice(2)}`;
  else if (defaultCountryDial === "+234" && /^0[789][01]\d{8}$/.test(cleaned)) candidate = `+234${cleaned.slice(1)}`;
  else if (defaultCountryDial === "+234" && /^[789][01]\d{8}$/.test(cleaned)) candidate = `+234${cleaned}`;
  else candidate = `${defaultCountryDial}${cleaned.replace(/^0/, "")}`;
  return /^\+[1-9]\d{7,14}$/.test(candidate) ? candidate : null;
}

export const phoneSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const n = normalisePhone(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Enter a valid phone number, e.g. 0803 123 4567 or +44 7700 900123" });
      return z.NEVER;
    }
    return n;
  });

export const intentionSchema = z.enum(INTENTIONS);
export const energyLevelsSchema = z.array(z.number().int().min(1).max(10)).max(MAX_ENERGY_LEVELS, `Pick up to ${MAX_ENERGY_LEVELS}`);

export const profileUpdateSchema = z.object({
  displayName: displayNameSchema.optional(),
  bio: z.string().trim().max(500, "Keep your bio under 500 characters").transform(capitaliseFirst).optional().nullable(),
  gender: z.enum(GENDERS).optional().nullable(),
  genderLabel: z.string().trim().max(40).optional().nullable(),
  pronouns: z.string().trim().max(30).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  region: z.string().trim().max(80).optional().nullable(),
  countryCode: z.string().length(2).toUpperCase().optional(),
  occupation: z.string().trim().max(80).transform(capitaliseFirst).optional().nullable(),
  education: z.string().trim().max(80).transform(capitaliseFirst).optional().nullable(),
  communicationStyle: z.enum(COMMUNICATION_STYLES).optional().nullable(),
  loveLanguages: z.array(z.string().max(20)).max(3).optional(),
  coreValues: z.array(z.string().max(20)).max(5).optional(),
  favouriteActivities: z.array(z.string().max(30)).max(8).optional(),
  lifestyle: z.record(z.string(), z.string().max(40)).optional(),
  datingEnabled: z.boolean().optional(),
  friendshipEnabled: z.boolean().optional(),
});

export const promptAnswerSchema = z.object({
  key: z.string().max(40),
  answer: z.string().trim().min(1, "Write an answer").max(300, "Keep it under 300 characters").transform(capitaliseFirst),
});

export const discoveryPreferencesSchema = z
  .object({
    mode: z.enum(["DATING", "FRIENDSHIP"]),
    discoverable: z.boolean(),
    minAge: z.number().int().min(18).max(100),
    maxAge: z.number().int().min(18).max(100),
    genders: z.array(z.enum(GENDERS)).max(4),
    maxDistanceKm: z.number().int().min(1).max(20000).nullable(),
    sameCountryOnly: z.boolean(),
    acceptableIntentions: z.array(intentionSchema).max(6),
  })
  .refine((v) => v.minAge <= v.maxAge, { message: "Minimum age must be below maximum age", path: ["minAge"] });

export const messageBodySchema = z.string().trim().min(1, "Write a message").max(2000, "Messages can be up to 2,000 characters").transform(capitaliseFirst);

export const activityInputSchema = z
  .object({
    categoryId: z.string().uuid(),
    title: z.string().trim().min(3, "Give it a short title").max(80).transform(capitaliseFirst),
    description: z.string().trim().min(10, "Add a few details so people know what to expect").max(1000).transform(capitaliseFirst),
    startsAt: z.string().datetime({ offset: true }),
    endsAt: z.string().datetime({ offset: true }).optional().nullable(),
    areaLabel: z
      .string()
      .trim()
      .min(2, "Add an area or neighbourhood")
      .max(120)
      .refine((v) => !/\b\d{1,5}\s+\w+\s+(street|st|road|rd|close|crescent|avenue|ave)\b/i.test(v), "Use an area name, not an exact address"),
    city: z.string().trim().min(2, "Choose a state or city").max(80),
    maxParticipants: z.number().int().min(2).max(50),
    intention: z.enum(["FRIENDSHIP", "DATING", "OPEN"]),
  })
  .refine((v) => Date.parse(v.startsAt) > Date.now() + 15 * 60_000, { message: "Pick a time at least 15 minutes from now", path: ["startsAt"] })
  .refine((v) => !v.endsAt || Date.parse(v.endsAt) > Date.parse(v.startsAt), { message: "End time must be after the start", path: ["endsAt"] });

export const momentInputSchema = z
  .object({
    kind: z.enum(["TEXT", "IMAGE", "VIDEO", "VOICE", "POLL", "QUESTION", "ACTIVITY"]),
    body: z.string().trim().max(1000).optional().nullable(),
    pollOptions: z.array(z.string().trim().min(1).max(60)).min(2).max(4).optional().nullable(),
    visibility: z.enum(["PUBLIC", "CONNECTIONS", "PRIVATE"]),
    isStory: z.boolean().default(false),
    uploadToken: z.string().max(2000).optional().nullable(),
    activityId: z.string().uuid().optional().nullable(),
  })
  .refine((v) => v.kind !== "POLL" || (v.pollOptions && v.pollOptions.length >= 2), { message: "Polls need at least two options", path: ["pollOptions"] })
  .refine((v) => !["TEXT", "QUESTION", "POLL"].includes(v.kind) || (v.body && v.body.length > 0), { message: "Write something to share", path: ["body"] });

export const reportInputSchema = z.object({
  reason: z.enum(REPORT_REASONS.map((r) => r.value) as [string, ...string[]]),
  details: z.string().trim().max(1000).optional().nullable(),
});

export const giftMessageSchema = z.string().trim().max(200, "Keep the note under 200 characters").optional().nullable();

export const checkinSchema = z.object({
  label: z.string().trim().min(2).max(120),
  checkInAt: z.string().datetime({ offset: true }),
  trustedContactName: z.string().trim().max(80).optional().nullable(),
  trustedContactEmail: z.string().trim().email().max(254).optional().nullable().or(z.literal("")),
  matchId: z.string().uuid().optional().nullable(),
  activityId: z.string().uuid().optional().nullable(),
});
