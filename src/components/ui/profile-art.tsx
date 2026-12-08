import { BadgeCheck } from "lucide-react";
import { sized } from "@/lib/media";
import Link from "next/link";
import { cn, hashString, initials } from "@/lib/utils";

/**
 * Profile imagery. Real uploaded photos render as images. Otherwise
 * (seeded demo personas, members without photos) we render deterministic,
 * abstract generated artwork. We never use stock photos of real people.
 */
const PALETTES = [
  // [soft shape, background, deep shape], all from the brand palette.
  ["#C77C82", "#F8E9E9", "#4A0D1C"],
  ["#A9BBA5", "#F8EBDD", "#43603F"],
  ["#E8B866", "#FFF9F0", "#751C32"],
  ["#751C32", "#F4DCDF", "#4A0D1C"],
  ["#5F7A5B", "#E4EBE0", "#3A0A16"],
  ["#E8B866", "#F5E1CE", "#4A0D1C"],
  ["#C77C82", "#FFF3E6", "#751C32"],
  ["#A9BBA5", "#F8E9E9", "#751C32"],
] as const;

export function ProfileArt({
  seed,
  name,
  photoUrl,
  className,
  rounded = "rounded-[var(--radius-card)]",
  showInitials = true,
  width = 320,
  priority = false,
}: {
  seed: string;
  name: string;
  photoUrl?: string | null;
  className?: string;
  rounded?: string;
  showInitials?: boolean;
  /** About how wide it is shown, in CSS pixels, so a right-sized copy is fetched. */
  width?: number;
  /** Load straight away (pictures at the top of the screen). */
  priority?: boolean;
}) {
  if (photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- signed, private media URLs aren't compatible with the image optimiser
      <img
        src={sized(photoUrl, width)}
        alt={`Photo of ${name}`}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : "auto"}
        className={cn("object-cover object-[50%_18%]", rounded, className)}
      />
    );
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
        <span className="absolute inset-0 grid place-items-center font-display text-[clamp(1rem,30cqw,4rem)] font-extrabold text-white [text-shadow:0_1px_8px_rgb(53_8_26/0.75)] [container-type:inline-size]">
          {initials(name)}
        </span>
      ) : null}
    </div>
  );
}

/** A round profile picture. Give it `href` (a profile link) and tapping the picture opens that profile. */
export function Avatar({ seed, name, photoUrl, size = 44, verified, className, href }: { seed: string; name: string; photoUrl?: string | null; size?: number; verified?: boolean; className?: string; href?: string }) {
  const picture = (
    <span className={cn("relative inline-block shrink-0", !href && className)} style={{ width: size, height: size }}>
      <ProfileArt seed={seed} name={name} photoUrl={photoUrl} rounded="rounded-full" className="size-full text-sm" width={size} />
      {verified ? (
        <span className="absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full bg-surface p-0.5" title="Photo verified">
          <BadgeCheck className="size-3.5 text-verified" aria-label="Photo verified" />
        </span>
      ) : null}
    </span>
  );
  return href ? (
    <Link href={href} aria-label={`${name}'s profile`} className={cn("relative z-10 inline-block shrink-0 rounded-full", className)}>
      {picture}
    </Link>
  ) : (
    picture
  );
}
