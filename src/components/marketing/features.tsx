import { Bot, Dna, Gift, Heart, MessageCircle, Sparkles, Star, Users } from "lucide-react";
import { Reveal } from "./motion";

const FEATURES = [
  { id: "love-dna", title: "Love DNA", body: "A playful compatibility profile built from your own answers. Share it only if you choose.", icon: Dna },
  { id: "vibe-check", title: "Vibe Check", body: "Three quick questions a day that start easy conversations. Streaks are optional.", icon: Sparkles },
  { id: "chemistry", title: "Chemistry Mode", body: "A blind introduction where profiles appear only when you both say yes.", icon: Heart },
  { id: "activities", title: "Activity Discovery", body: "Food crawls, runs, game nights and trips. Hosts approve every guest.", icon: Users, social: true },
  { id: "communities", title: "Communities", body: "Start a group around what you love, or join one, and chat together.", icon: MessageCircle, social: true },
  { id: "gifts", title: "Virtual Gifts", body: "Roses, coffees and bestie badges with a note. Free gifts refresh every week.", icon: Gift },
  { id: "progress", title: "Connection Journey", body: "Watch a connection grow through the things you share and milestones you both confirm.", icon: Star },
  { id: "cupid", title: "Cupid AI", body: "Optional help with your bio, openers and date ideas. It never messages for you.", icon: Bot },
];

export function FeatureGrid() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {FEATURES.map(({ id, title, body, icon: I, social }, i) => (
        <Reveal key={id} delay={i * 0.04}>
          <article id={id} className="theme-ivory h-full rounded-[var(--radius-card)] border border-ink/10 p-4 shadow-soft sm:p-5">
            {/* Friendship and activity features are marked in sage. */}
            <span className={social ? "grid size-11 place-items-center rounded-xl bg-sage text-plum" : "grid size-11 place-items-center rounded-xl bg-panel text-cream"}>
              <I className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-lg font-bold text-ink">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{body}</p>
          </article>
        </Reveal>
      ))}
    </div>
  );
}
