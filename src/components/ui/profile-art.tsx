import { BadgeCheck } from "lucide-react";
import { cn, hashString, initials } from "@/lib/utils";

/**
 * Profile imagery. Real uploaded photos render as images. Otherwise
 * (seeded demo personas, members without photos) we render deterministic,
 * abstract generated artwork. We never use stock photos of real people.
 */
const PALETTES = [
  ["#FF6B5B", "#F4DCE7", "#2D142C"],
  ["#C8B6FF", "#DDF0E8", "#4A2648"],
  ["#FFB4A2", "#FAF6F0", "#6A4BD4"],
  ["#E98A9A", "#EAE4F7", "#2D142C"],
  ["#8B6FE8", "#FBE3E6", "#241E26"],
  ["#2F8A66", "#DDF0E8", "#2D142C"],
  ["#F2A65A", "#FFF4E4", "#4A2648"],
  ["#5B6CF0", "#EAE4F7", "#2D142C"],
] as const;

export function ProfileArt({
  seed,
  name,
  photoUrl,
  className,
  rounded = "rounded-[var(--radius-card)]",
  showInitials = true,
}: {
  seed: string;
  name: string;
  photoUrl?: string | null;
  className?: string;
  rounded?: string;
  showInitials?: boolean;
}) {
  if (photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- signed, private media URLs aren't compatible with the image optimiser
    return <img src={photoUrl} alt={`Photo of ${name}`} loading="lazy" className={cn("object-cover", rounded, className)} />;
  }
  const h = hashString(seed);
  const [a, b, c] = PALETTES[h % PALETTES.length]!;
  const cx1 = 20 + (h % 50);
  const cy1 = 15 + ((h >> 3) % 40);
  const cx2 = 50 + ((h >> 6) % 40);
  const cy2 = 55 + ((h >> 9) % 35);
  const rot = (h >> 12) % 360;
  return (
    <div role="img" aria-label={`Generated artwork for ${name}`} className={cn("relative overflow-hidden", rounded, className)} style={{ background: b }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <radialGradient id={`g1-${h}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={a} stopOpacity="0.95" />
            <stop offset="100%" stopColor={a} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`g2-${h}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={c} stopOpacity="0.55" />
            <stop offset="100%" stopColor={c} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={cx1} cy={cy1} r="48" fill={`url(#g1-${h})`} />
        <circle cx={cx2} cy={cy2} r="42" fill={`url(#g2-${h})`} />
        <g transform={`rotate(${rot} 50 50)`} opacity="0.18">
          <path d="M-10 70 Q 25 50 50 70 T 110 70" stroke={c} strokeWidth="1.2" fill="none" />
          <path d="M-10 80 Q 25 60 50 80 T 110 80" stroke={c} strokeWidth="1.2" fill="none" />
        </g>
      </svg>
      {showInitials ? (
        <span className="absolute inset-0 grid place-items-center font-display text-[clamp(1rem,30cqw,4rem)] font-extrabold text-white/90 drop-shadow-sm [container-type:inline-size]">
          {initials(name)}
        </span>
      ) : null}
    </div>
  );
}

export function Avatar({ seed, name, photoUrl, size = 44, verified, className }: { seed: string; name: string; photoUrl?: string | null; size?: number; verified?: boolean; className?: string }) {
  return (
    <span className={cn("relative inline-block shrink-0", className)} style={{ width: size, height: size }}>
      <ProfileArt seed={seed} name={name} photoUrl={photoUrl} rounded="rounded-full" className="size-full text-sm" />
      {verified ? (
        <span className="absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full bg-surface p-0.5" title="Photo verified">
          <BadgeCheck className="size-3.5 text-verified" aria-label="Photo verified" />
        </span>
      ) : null}
    </span>
  );
}
