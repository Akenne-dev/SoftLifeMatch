import {
  ArrowRight,
  BadgeCheck,
  Bot,
  CalendarHeart,
  Coffee,
  Compass,
  EyeOff,
  Flag,
  Heart,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Sparkles,
  Timer,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { FeatureGrid } from "@/components/marketing/features";
import { Hero } from "@/components/marketing/hero";
import { ModeDemo } from "@/components/marketing/interactive";
import { Reveal } from "@/components/marketing/motion";
import { Button } from "@/components/ui/button";
import { ProfileArt } from "@/components/ui/profile-art";
import { INTENTION_INFO, INTENTIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";

function SectionHeading({ eyebrow, title, body, invert, center = true }: { eyebrow: string; title: string; body?: string; invert?: boolean; center?: boolean }) {
  return (
    <Reveal className={cn("max-w-3xl", center && "mx-auto text-center")}>
      <p className={cn("text-sm font-bold uppercase tracking-[0.18em]", invert ? "text-lavender" : "text-coral-deep")}>{eyebrow}</p>
      <h2 className={cn("mt-4 text-balance font-display text-4xl font-extrabold leading-[1.08] sm:text-5xl", invert ? "text-cream" : "text-plum")}>{title}</h2>
      {body ? <p className={cn("mt-5 text-lg leading-relaxed", invert ? "text-cream/75" : "text-plum-muted")}>{body}</p> : null}
    </Reveal>
  );
}

const INTENTION_ICONS = { FRIENDSHIP: Users, ACTIVITY_PARTNER: Compass, CASUAL: Sparkles, SLOW_DATING: Coffee, SERIOUS: HeartHandshake, UNCERTAIN: Heart } as const;
const INTENTION_TONES = {
  FRIENDSHIP: "bg-mist text-lavender-deep",
  ACTIVITY_PARTNER: "bg-mint text-mint-deep",
  CASUAL: "bg-[#ffe6e2] text-coral-deep",
  SLOW_DATING: "bg-cream-deep text-[#8a5a12]",
  SERIOUS: "bg-[#efe4ee] text-plum",
  UNCERTAIN: "bg-blush text-plum",
} as const;

const STEPS = [
  { n: "01", title: "Create your profile", body: "Share your interests, your connection energy and what you're looking for, from friendship to forever." },
  { n: "02", title: "Discover your people", body: "Switch between Dating and Friendship & Activity modes. Every recommendation tells you why it appears." },
  { n: "03", title: "Connect through shared interests", body: "Like, play Chemistry, answer Vibe Checks together or join an activity. Start with what you share." },
  { n: "04", title: "Take things at your own pace", body: "No pressure, no guilt streaks, no forced labels. Grow your Connection Journey only when you're both ready." },
];

const SAFETY = [
  { icon: BadgeCheck, title: "Profile verification", body: "Our team reviews selfie checks. The badge appears only when verification succeeds." },
  { icon: Flag, title: "Report and block", body: "Available everywhere. A block ends the match and the chat, and reporters stay anonymous." },
  { icon: ShieldCheck, title: "Human moderation", body: "People review reports, backed by automated spam and scam detection." },
  { icon: EyeOff, title: "Your privacy", body: "Your exact location, email, phone and birthday are never shown. We don't sell your data." },
  { icon: Lock, title: "Matched messaging", body: "Only people you match with can message you." },
  { icon: Timer, title: "Date check-ins", body: "Schedule a check-in before meeting. If you don't confirm you're safe, we can email someone you trust." },
];

const PLANS = [
  { name: "Free", price: "₦0", note: "forever", features: ["Browse and match in your area", "See who liked you (always free)", "Messaging with your matches", "Vibe Check, Love DNA and Chemistry Mode", "Activities, Moments and weekly free gifts"], cta: "Join free", highlight: true },
  { name: "SoftLife Plus", price: "₦2,500", note: "per month", features: ["Everything in Free", "Advanced discovery filters", "Travel mode for another city", "More Cupid AI suggestions", "Profile themes"], cta: "Coming soon", highlight: false },
  { name: "SoftLife Premium", price: "₦5,000", note: "per month", features: ["Everything in Plus", "Monthly premium gift credits", "Priority verification review", "Read receipt controls", "Incognito browsing"], cta: "Coming soon", highlight: false },
];

const FAQ = [
  ["Is SoftLifeMatch for dating or friendship?", "Both, clearly separated. You choose your intentions and switch between Dating and Friendship & Activity modes. Switch dating off and romantic gifts, Chemistry Mode and dating activities can't reach you."],
  ["Can I join from outside Nigeria?", "Yes. Nigeria is our main focus for now, but any adult (18+) anywhere can join. You can limit discovery to your own country in settings if you prefer."],
  ["How do you keep people safe?", "Adults-only sign-up, reporting and blocking everywhere, human moderation, scam detection, privacy controls and date check-ins. No platform can promise zero bad actors, so we give you the tools and act on reports."],
  ["Do I have to pay?", "Matching, messaging, likes and activities are free, and so are the weekly gifts. Paid extras open once secure payments launch."],
  ["Can I delete my account?", "Yes, from settings at any time. Your profile is hidden immediately and permanently deleted after a 30-day grace period."],
];

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <Hero />

      {/* Intentions */}
      <section id="discover" aria-labelledby="intentions-title" className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
        <SectionHeading eyebrow="Different people, different intentions" title="However you connect, there's room for you here" body="Pick one intention or several. They're visible on your profile, so everyone knows what you're looking for before saying hi." />
        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {INTENTIONS.map((key, i) => {
            const info = INTENTION_INFO[key];
            const I = INTENTION_ICONS[key];
            return (
              <Reveal key={key} delay={i * 0.05}>
                <div className="h-full rounded-[var(--radius-card)] border border-plum/8 bg-white p-4 shadow-soft sm:p-6 transition hover:-translate-y-1 hover:shadow-lift">
                  <span className={cn("grid size-12 place-items-center rounded-2xl", INTENTION_TONES[key])}>
                    <I className="size-6" />
                  </span>
                  <h3 className="mt-4 font-display text-base font-bold text-plum sm:text-xl">{info.label}</h3>
                  <p className="mt-1.5 text-sm text-plum-muted sm:text-base">{info.description}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Dating vs Friendship */}
      <section aria-labelledby="modes-title" className="bg-cream-deep/60 py-14 lg:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <SectionHeading eyebrow="Two modes, one you" title="Dating and friendship, clearly apart" body="Switch modes in one tap. Colours, filters and discovery change with you, and you control where you're visible." />
          <Reveal className="mt-8">
            <ModeDemo />
          </Reveal>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" aria-labelledby="how-title" className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
        <SectionHeading eyebrow="How it works" title="From hello to something beautiful, in four steps" />
        <ol className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 0.08}>
              <li className="relative h-full overflow-hidden rounded-[var(--radius-card)] bg-plum p-6 text-cream shadow-lift">
                <span className="font-display text-6xl font-black text-white/10">{s.n}</span>
                <h3 className="mt-2 font-display text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-cream/75">{s.body}</p>
                <span className="absolute -bottom-8 -right-8 size-28 rounded-full bg-coral/30 blur-2xl" aria-hidden />
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* Features */}
      <section id="features" aria-labelledby="features-title" className="bg-cream-deep/60 py-14 lg:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHeading eyebrow="Features" title="Made for fun. Built for real connection." body="Eight ways to meet people that feel more like you." />
          <div className="mt-10">
            <FeatureGrid />
          </div>
        </div>
      </section>

      {/* Safety & trust */}
      <section id="safety" aria-labelledby="safety-title" className="py-14 lg:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHeading eyebrow="Safety & trust" title="Designed for real people" body="No honest app can promise zero bad actors. We give you the tools to stay safe and act on reports." />
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {SAFETY.map(({ icon: I, title, body }, i) => (
              <Reveal key={title} delay={i * 0.04}>
                <div className="h-full rounded-[var(--radius-card)] bg-white p-4 shadow-soft sm:p-6">
                  <span className="grid size-11 place-items-center rounded-xl bg-plum text-cream">
                    <I className="size-5" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold text-plum">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-plum-muted">{body}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <p className="mt-8 text-center text-sm">
            <Link href="/safety" className="font-semibold text-coral-deep underline-offset-4 hover:underline">
              Visit the Safety centre <ArrowRight className="inline size-4" />
            </Link>
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" aria-labelledby="pricing-title" className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
        <SectionHeading eyebrow="Pricing" title="Free where it matters. Extras if you want them." body="Seeing who likes you, messaging your matches and meeting people are always free. Paid plans open once secure payments launch." />
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {PLANS.map((p, i) => (
            <Reveal key={p.name} delay={i * 0.06}>
              <div className={cn("flex h-full flex-col rounded-[var(--radius-panel)] p-7", p.highlight ? "bg-plum text-cream shadow-lift" : "border border-plum/10 bg-white text-plum shadow-soft")}>
                <h3 className="font-display text-xl font-bold">{p.name}</h3>
                <p className="mt-4">
                  <span className="font-display text-4xl font-extrabold">{p.price}</span> <span className={p.highlight ? "text-cream/70" : "text-plum-muted"}>{p.note}</span>
                </p>
                <ul className="mt-6 flex-1 space-y-3">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <BadgeCheck className={cn("mt-0.5 size-4 shrink-0", p.highlight ? "text-lavender" : "text-lavender-deep")} /> {f}
                    </li>
                  ))}
                </ul>
                {p.highlight ? (
                  <Button asChild variant="coral" className="mt-8">
                    <Link href="/signup">{p.cta}</Link>
                  </Button>
                ) : (
                  <Button variant="outline" className="mt-8" disabled aria-disabled>
                    {p.cta}
                  </Button>
                )}
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-plum-muted">Prices in Nigerian naira, shown for transparency ahead of launch. They may change before payments go live.</p>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="bg-cream-deep/60 py-14 lg:py-20">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <SectionHeading eyebrow="FAQ" title="Questions, honestly answered" />
          <div className="mt-8 divide-y divide-plum/10 rounded-[var(--radius-card)] border border-plum/10 bg-white">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-bold text-plum">
                  {q}
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-cream text-plum transition group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 leading-relaxed text-plum-muted">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section aria-labelledby="cta-title" className="px-5 py-14 sm:px-8 lg:py-20">
        <Reveal>
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.4rem] bg-plum px-6 py-14 text-center shadow-lift sm:px-12 sm:py-16">
            <div className="absolute -left-24 -top-24 size-80 rounded-full bg-coral/35 blur-3xl" aria-hidden />
            <div className="absolute -bottom-24 -right-24 size-96 rounded-full bg-lavender/30 blur-3xl" aria-hidden />
            <div className="relative">
              <div className="mx-auto flex w-fit -space-x-3">
                {["amara-1", "femi-1", "zainab-1", "ebuka-1", "simi-1"].map((s) => (
                  <ProfileArt key={s} seed={s} name={s.split("-")[0]!} className="size-12 border-4 border-plum text-xs" rounded="rounded-full" />
                ))}
              </div>
              <h2 id="cta-title" className="mx-auto mt-8 max-w-3xl text-balance font-display text-4xl font-extrabold text-cream sm:text-6xl">
                Your next favourite person is out there.
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-lg text-cream/75">A friend, an adventure buddy, a little chemistry, or your person. Start with good vibes.</p>
              <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
                <Button asChild size="lg" variant="coral">
                  <Link href="/signup">
                    Join SoftLifeMatch <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="light">
                  <Link href="/login">I already have an account</Link>
                </Button>
              </div>
              <p className="mt-6 flex items-center justify-center gap-4 text-sm text-cream/60">
                <span className="flex items-center gap-1.5">
                  <UserCheck className="size-4" /> 18+ only
                </span>
                <span className="flex items-center gap-1.5">
                  <CalendarHeart className="size-4" /> Free to join
                </span>
                <span className="flex items-center gap-1.5">
                  <Bot className="size-4" /> No bots sending messages for anyone
                </span>
              </p>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
