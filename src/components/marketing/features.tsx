import { Bot, Dna, Gift, Heart, MessageCircle, Sparkles, Star, Users } from "lucide-react";
import { Reveal } from "./motion";

const FEATURES = [
  { id: "love-dna", title: "Love DNA", body: "A playful compatibility profile built from your own answers. Share it only if you choose.", icon: Dna },
  { id: "vibe-check", title: "Vibe Check", body: "Three quick questions a day that start easy conversations. Streaks are optional.", icon: Sparkles },
  { id: "chemistry", title: "Chemistry Mode", body: "A blind introduction where profiles appear only when you both say yes.", icon: Heart },
  { id: "activities", title: "Activity Discovery", body: "Food crawls, runs, game nights and trips. Hosts approve every guest.", icon: Users },
  { id: "moments", title: "Social Moments", body: "Photos, short videos, polls and stories, with privacy controls on every post.", icon: MessageCircle },
  { id: "gifts", title: "Virtual Gifts", body: "Roses, coffees and bestie badges with a note. Free gifts refresh every week.", icon: Gift },
  { id: "progress", title: "Connection Journey", body: "Watch a connection grow through moments you share and milestones you both confirm.", icon: Star },
  { id: "cupid", title: "Cupid AI", body: "Optional help with your bio, openers and date ideas. It never messages for you.", icon: Bot },
];

export function FeatureGrid() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {FEATURES.map(({ id, title, body, icon: I }, i) => (
        <Reveal key={id} delay={i * 0.04}>
          <article id={id} className="h-full rounded-[var(--radius-card)] bg-white p-4 shadow-soft sm:p-5">
            <span className="grid size-11 place-items-center rounded-xl bg-mist text-lavender-deep">
              <I className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-lg font-bold text-plum">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-plum-muted">{body}</p>
          </article>
        </Reveal>
      ))}
    </div>
  );
}
