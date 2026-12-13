import { timingSafeEqual } from "node:crypto";
import { randomInt } from "node:crypto";
import { googleSignupSchema, loginSchema, passwordSchema, phoneSchema, registerSchema } from "@/lib/validation";
import { randomToken, sha256 } from "@/server/auth/providers";
import { GOOGLE_SIGNUP_COOKIE, openGoogleSignup } from "@/server/auth/google";
import { profileCompletion } from "@/server/domain/achievements";
import { createAccountRecords } from "@/server/services/accounts";
import { audit } from "@/server/services/activityLog";
import { emailTemplates, sendEmail } from "@/server/services/email";
import { beginTwoFactorSetup, checkSecondFactor, confirmTwoFactorSetup, disableTwoFactor, isTwoFactorOn, newRecoverySet, twoFactorStatus } from "@/server/services/twoFactor";
import { sendSms } from "@/server/services/sms";
import { loadViewer, requireViewer, type GraphQLContext } from "../context";
import { AppError, badInput, guard } from "../errors";
import type { Resolvers, VerificationDispatch } from "../generated/resolvers-types";
import { createLoaders } from "../loaders";
import { enforce } from "../rateLimit";
import { parseInput } from "../util";
import { loadPrivacy, loadPreferences, loadSubscriptionStatus } from "./shared";

async function signInAs(ctx: GraphQLContext, userId: string) {
  await ctx.auth.startSession(userId, ctx.jar);
  ctx.viewer = await loadViewer(ctx.db, userId);
  ctx.loaders = createLoaders(ctx.db, userId);
  if (!ctx.viewer) throw new AppError("UNAUTHENTICATED", "We couldn't sign you in. Please try again.");
  return ctx.viewer;
}

/** A banned person cannot open a new account with the same email address. */
async function assertEmailAllowed(ctx: GraphQLContext, email: string): Promise<void> {
  const banned = await ctx.db.asService((q) => q.one(`select 1 from public.banned_emails where email = lower($1)`, [email]));
  if (banned) throw new AppError("FORBIDDEN", "This email address can't be used to create an account.");
}

function dispatchMessage(channel: "email" | "sms", result: { configured: boolean; delivered: boolean }, target: string): VerificationDispatch {
  if (result.delivered) {
    return { delivered: true, deliveryConfigured: true, channel, message: channel === "email" ? `We've sent a link to ${target}. Check your inbox and spam folder.` : `We've sent a code to ${target}.` };
  }
  return {
    delivered: false,
    deliveryConfigured: result.configured,
    channel,
    message: result.configured
      ? "We couldn't send that right now. Please try again in a few minutes."
      : `${channel === "email" ? "Email" : "SMS"} delivery isn't set up yet. Please contact support.`,
  };
}

async function sendVerificationEmail(ctx: GraphQLContext, userId: string, email: string): Promise<VerificationDispatch> {
  const token = randomToken();
  await ctx.db.asService(async (q) => {
    await q.query(`update public.verification_records set status = 'EXPIRED' where user_id = $1 and kind = 'EMAIL' and status = 'PENDING'`, [userId]);
    await q.query(
      `insert into public.verification_records (user_id, kind, target, secret_hash, expires_at) values ($1, 'EMAIL', $2, $3, now() + interval '24 hours')`,
      [userId, email, sha256(token)],
    );
  });
  const url = `${ctx.env.APP_URL}/verify-email?token=${token}`;
  const t = emailTemplates.verifyEmail(url);
  const result = await sendEmail(email, t.subject, t.html, t.text);
  return dispatchMessage("email", result, email);
}

export const accountResolvers: Resolvers = {
  Query: {
    health: () => "ok",
    me: (_p, _a, ctx) => ctx.viewer,
    twoFactorStatus: (_p, _a, ctx) => guard(async () => twoFactorStatus(ctx.db, requireViewer(ctx).id)),
    appConfig: (_p, _a, ctx) => ({
      authProvider: ctx.auth.name,
      storageProvider: ctx.env.storageProvider,
      aiConfigured: ctx.env.aiConfigured,
      paymentsConfigured: ctx.env.paymentsConfigured,
      emailConfigured: ctx.env.emailConfigured,
      smsConfigured: ctx.env.smsConfigured,
      googleConfigured: ctx.env.googleConfigured,
    }),
    pendingGoogleSignup: async (_p, _a, ctx) => {
      const pending = await openGoogleSignup(ctx.env, ctx.jar.get(GOOGLE_SIGNUP_COOKIE));
      return pending ? { email: pending.email, name: pending.name } : null;
    },
  },

  Mutation: {
    startTwoFactorSetup: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("login", `2fa-setup:${viewer.id}`);
        const setup = await beginTwoFactorSetup(ctx.db, ctx.env.sessionSecret, viewer.id, viewer.email);
        if (!setup) throw badInput("Two-factor sign-in is already on. Turn it off first if you want to set it up again.");
        return setup;
      }),

    confirmTwoFactorSetup: (_p, { code }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("login", `2fa:${viewer.id}`);
        const codes = await confirmTwoFactorSetup(ctx.db, ctx.env.sessionSecret, viewer.id, code);
        if (!codes) throw badInput("That code isn't right. Check the newest code in your app and try again.");
        await ctx.db.asService((q) => audit(q, { actorId: viewer.id, action: "auth.two_factor_enabled", ip: ctx.ip }));
        return codes;
      }),

    disableTwoFactor: (_p, { code }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("login", `2fa:${viewer.id}`);
        if (!(await checkSecondFactor(ctx.db, ctx.env.sessionSecret, viewer.id, code))) throw badInput("That code isn't right, so two-factor sign-in stays on.");
        await disableTwoFactor(ctx.db, viewer.id);
        await ctx.db.asService((q) => audit(q, { actorId: viewer.id, action: "auth.two_factor_disabled", ip: ctx.ip }));
        return true;
      }),

    regenerateRecoveryCodes: (_p, { code }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("login", `2fa:${viewer.id}`);
        if (!(await checkSecondFactor(ctx.db, ctx.env.sessionSecret, viewer.id, code))) throw badInput("That code isn't right.");
        return newRecoverySet(ctx.db, viewer.id);
      }),

    register: (_p, { input }, ctx) =>
      guard(async () => {
        enforce("register", ctx.ip);
        const values = parseInput(registerSchema, input);
        await assertEmailAllowed(ctx, values.email);
        const { userId, emailConfirmed } = await ctx.auth.createIdentity({
          email: values.email,
          password: values.password,
          displayName: values.displayName,
        });
        try {
          await ctx.db.asService((q) =>
            createAccountRecords(q, {
              userId,
              email: values.email,
              displayName: values.displayName,
              dateOfBirth: values.dateOfBirth,
              referralCode: values.referralCode,
              emailVerified: emailConfirmed,
              ip: ctx.ip,
              action: "auth.register",
            }),
          );
        } catch (error) {
          await ctx.auth.deleteIdentity(userId);
          throw error;
        }
        const requiresEmailConfirmation = ctx.auth.name === "supabase" && !emailConfirmed;
        if (requiresEmailConfirmation) {
          const viewer = await loadViewer(ctx.db, userId);
          return { viewer: viewer!, requiresEmailConfirmation };
        }
        const viewer = await signInAs(ctx, userId);
        if (ctx.auth.name === "local") await sendVerificationEmail(ctx, userId, values.email);
        return { viewer, requiresEmailConfirmation: false };
      }),

    login: (_p, { input }, ctx) =>
      guard(async () => {
        enforce("login", ctx.ip);
        const values = parseInput(loginSchema, input);
        enforce("login", `email:${values.email}`);
        const identity = await ctx.auth.login(values.email, values.password, ctx.jar);
        // With two-factor on, the password alone isn't enough: undo the sign-in unless the code is right.
        if (await isTwoFactorOn(ctx.db, identity.userId)) {
          const code = values.twoFactorCode?.trim();
          if (!code) {
            await ctx.auth.logout(ctx.jar);
            throw new AppError("TWO_FACTOR_REQUIRED", "Enter the 6-digit code from your authenticator app. If you lost your phone, use a recovery code.");
          }
          try {
            enforce("login", `2fa:${identity.userId}`);
          } catch (error) {
            await ctx.auth.logout(ctx.jar);
            throw error;
          }
          if (!(await checkSecondFactor(ctx.db, ctx.env.sessionSecret, identity.userId, code))) {
            await ctx.auth.logout(ctx.jar);
            throw new AppError("UNAUTHENTICATED", "That code isn't right, or it was already used. Try the newest code, or a recovery code.");
          }
        }
        const viewer = await signInAs(ctx, identity.userId);
        await ctx.db.asService((q) => audit(q, { actorId: viewer.id, action: "auth.login", ip: ctx.ip }));
        return { viewer, requiresEmailConfirmation: false };
      }),

    completeGoogleSignup: (_p, { input }, ctx) =>
      guard(async () => {
        enforce("register", ctx.ip);
        const pending = await openGoogleSignup(ctx.env, ctx.jar.get(GOOGLE_SIGNUP_COOKIE));
        if (!pending || !ctx.env.googleConfigured) throw badInput("Your Google sign-up timed out. Please choose Continue with Google again.");
        const values = parseInput(googleSignupSchema, input);
        await assertEmailAllowed(ctx, pending.email);
        const userId = await ctx.db.asService(async (q) => {
          const taken = await q.one(`select 1 from auth.users where lower(email) = lower($1)`, [pending.email]);
          if (taken) throw new AppError("CONFLICT", "An account with this email already exists. Go to log in and choose Continue with Google.");
          const row = await q.one<{ id: string }>(`insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id`, [pending.email]);
          await createAccountRecords(q, {
            userId: row!.id,
            email: pending.email,
            displayName: values.displayName,
            dateOfBirth: values.dateOfBirth,
            referralCode: values.referralCode,
            emailVerified: true,
            ip: ctx.ip,
            action: "auth.register_google",
          });
          await q.query(`insert into public.oauth_identities (provider, subject, user_id) values ('GOOGLE', $1, $2)`, [pending.subject, row!.id]);
          return row!.id;
        });
        ctx.jar.delete(GOOGLE_SIGNUP_COOKIE, { path: "/" });
        const viewer = await signInAs(ctx, userId);
        return { viewer, requiresEmailConfirmation: false };
      }),

    logout: async (_p, _a, ctx) => {
      await ctx.auth.logout(ctx.jar);
      ctx.viewer = null;
      return true;
    },

    refreshSession: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        await ctx.auth.refresh({ userId: viewer.id }, ctx.jar);
        return { viewer, requiresEmailConfirmation: false };
      }),

    setEmailNotifications: (_p, { enabled }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asService((q) => q.query(`update public.users set email_notifications = $2 where id = $1`, [viewer.id, enabled]));
        return enabled;
      }),

    requestEmailVerification: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        enforce("verification", viewer.id);
        if (viewer.email_verified_at) {
          return { delivered: false, deliveryConfigured: ctx.env.emailConfigured, channel: "email", message: "Your email is already confirmed." };
        }
        if (ctx.auth.name === "supabase") {
          return {
            delivered: false,
            deliveryConfigured: true,
            channel: "email",
            message: "Supabase sends a confirmation link when you sign up. Check your inbox and spam folder.",
          };
        }
        return sendVerificationEmail(ctx, viewer.id, viewer.email);
      }),

    verifyEmail: (_p, { token }, ctx) =>
      guard(async () => {
        enforce("verification", ctx.ip);
        const userId = await ctx.db.asService(async (q) => {
          const rec = await q.one<{ id: string; user_id: string }>(
            `select id, user_id from public.verification_records
             where kind = 'EMAIL' and status = 'PENDING' and secret_hash = $1 and expires_at > now()`,
            [sha256(token)],
          );
          if (!rec) return null;
          await q.query(`update public.verification_records set status = 'APPROVED', reviewed_at = now() where id = $1`, [rec.id]);
          await q.query(`update public.users set email_verified_at = now() where id = $1`, [rec.user_id]);
          await q.query(`update auth.users set email_confirmed_at = now() where id = $1`, [rec.user_id]).catch(() => undefined);
          await audit(q, { actorId: rec.user_id, action: "auth.email_verified", ip: ctx.ip });
          return rec.user_id;
        });
        if (!userId) throw badInput("This confirmation link has expired or was already used. Request a new one from settings.");
        const viewer = await loadViewer(ctx.db, userId);
        if (ctx.viewer?.id === userId) ctx.viewer = viewer;
        return viewer!;
      }),

    requestPhoneVerification: (_p, { phone }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("verification", viewer.id);
        const normalised = parseInput(phoneSchema, phone);
        const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
        await ctx.db.asService(async (q) => {
          const taken = await q.one(`select 1 from public.users where phone = $1 and id <> $2 and deleted_at is null`, [normalised, viewer.id]);
          if (taken) throw new AppError("CONFLICT", "That phone number is already linked to another account.");
          await q.query(`update public.verification_records set status = 'EXPIRED' where user_id = $1 and kind = 'PHONE' and status = 'PENDING'`, [viewer.id]);
          await q.query(
            `insert into public.verification_records (user_id, kind, target, secret_hash, expires_at) values ($1, 'PHONE', $2, $3, now() + interval '10 minutes')`,
            [viewer.id, normalised, sha256(`${viewer.id}:${code}`)],
          );
        });
        const result = await sendSms(normalised, `Your SoftLifeMatch code is ${code}. It expires in 10 minutes. Never share it with anyone.`);
        return dispatchMessage("sms", result, normalised);
      }),

    verifyPhone: (_p, { code }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("verification", `phone-verify:${viewer.id}`);
        const outcome = await ctx.db.asService(async (q) => {
          const rec = await q.one<{ id: string; target: string; secret_hash: string; attempts: number }>(
            `select id, target, secret_hash, attempts from public.verification_records
             where user_id = $1 and kind = 'PHONE' and status = 'PENDING' and expires_at > now()
             order by created_at desc limit 1 for update`,
            [viewer.id],
          );
          if (!rec) return "EXPIRED" as const;
          if (rec.attempts >= 5) {
            await q.query(`update public.verification_records set status = 'EXPIRED' where id = $1`, [rec.id]);
            return "LOCKED" as const;
          }
          const expected = Buffer.from(rec.secret_hash, "hex");
          const actual = Buffer.from(sha256(`${viewer.id}:${code.trim()}`), "hex");
          if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
            await q.query(`update public.verification_records set attempts = attempts + 1 where id = $1`, [rec.id]);
            return "WRONG" as const;
          }
          await q.query(`update public.verification_records set status = 'APPROVED', reviewed_at = now() where id = $1`, [rec.id]);
          await q.query(`update public.users set phone = $2, phone_verified_at = now() where id = $1`, [viewer.id, rec.target]);
          await audit(q, { actorId: viewer.id, action: "auth.phone_verified", ip: ctx.ip });
          return "OK" as const;
        });
        if (outcome === "EXPIRED") throw badInput("That code has expired. Request a new one.");
        if (outcome === "LOCKED") throw badInput("Too many attempts. Request a new code.");
        if (outcome === "WRONG") throw badInput("That code isn't right. Check the message and try again.");
        ctx.viewer = await loadViewer(ctx.db, viewer.id);
        return ctx.viewer!;
      }),

    requestPasswordReset: (_p, { email }, ctx) =>
      guard(async () => {
        enforce("passwordReset", ctx.ip);
        const normalised = email.trim().toLowerCase();
        enforce("passwordReset", `email:${normalised}`);
        const generic = "If an account exists for that email, we've sent a reset link.";
        const begun = await ctx.auth.beginPasswordReset(normalised);
        const configured = ctx.env.emailConfigured || ctx.auth.name === "supabase";
        if (begun && !("delegated" in begun)) {
          const url = `${ctx.env.APP_URL}/reset-password?token=${begun.token}`;
          const t = emailTemplates.passwordReset(url);
          await sendEmail(normalised, t.subject, t.html, t.text);
        }
        // The same answer whether or not the account exists.
        return {
          delivered: false,
          deliveryConfigured: configured,
          channel: "email",
          message: configured ? generic : "Email delivery isn't set up yet. Please contact support.",
        };
      }),

    resetPassword: (_p, { token, newPassword }, ctx) =>
      guard(async () => {
        enforce("passwordReset", ctx.ip);
        const password = parseInput(passwordSchema, newPassword);
        await ctx.auth.completePasswordReset(token, password, ctx.jar);
        return true;
      }),
  },

  Viewer: {
    emailNotifications: async (v, _a, ctx) => {
      const row = await ctx.db.asService((q) => q.one<{ on: boolean }>(`select email_notifications as on from public.users where id = $1`, [v.id]));
      return row?.on ?? true;
    },
    emailVerified: (v) => Boolean(v.email_verified_at),
    phoneVerified: (v) => Boolean(v.phone_verified_at),
    statusReason: (v) => v.status_reason,
    suspendedUntil: (v) => v.suspended_until,
    onboardingCompleted: (v) => Boolean(v.onboarding_completed_at),
    deletionRequestedAt: (v) => v.deletion_requested_at,
    createdAt: (v) => v.created_at,
    profile: (v, _a, ctx) => ctx.loaders.profile.load(v.id),
    privacy: (v, _a, ctx) => loadPrivacy(ctx, v.id),
    preferences: (v, _a, ctx) => loadPreferences(ctx, v.id),
    subscription: (v, _a, ctx) => loadSubscriptionStatus(ctx, v.id),
    referralCode: async (v, _a, ctx) => {
      const row = await ctx.db.asUser(v.id, (q) =>
        q.one<{ code: string }>(`select code from public.referrals where referrer_id = $1 and referred_user_id is null order by created_at limit 1`, [v.id]),
      );
      return row?.code ?? null;
    },
    profileCompletion: async (v, _a, ctx) => {
      const counts = await ctx.db.asUser(v.id, (q) =>
        q.one<{ photos: number; interests: number; intentions: number; prompts: number; dna: number; bio: string | null; city: string | null; comm: string | null }>(
          `select (select count(*)::int from public.profile_photos where user_id = $1 and deleted_at is null) as photos,
                  (select count(*)::int from public.user_interests where user_id = $1) as interests,
                  (select count(*)::int from public.dating_intentions where user_id = $1) as intentions,
                  (select count(*)::int from public.profile_prompts where user_id = $1) as prompts,
                  (select count(*)::int from public.love_dna_results where user_id = $1) as dna,
                  p.bio, p.city, p.communication_style as comm
           from public.profiles p where p.user_id = $1`,
          [v.id],
        ),
      );
      if (!counts) return { percent: 0, missing: ["Create your profile"] };
      return profileCompletion({
        hasPhoto: counts.photos > 0,
        bio: counts.bio,
        interests: counts.interests,
        intentions: counts.intentions,
        prompts: counts.prompts,
        city: counts.city,
        communicationStyle: counts.comm,
        hasLoveDna: counts.dna > 0,
      });
    },
  },
};
