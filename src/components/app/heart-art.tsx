import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Line-drawn hearts for page headers, drawn as vectors so they stay sharp at
 * any size (the earlier cropped pictures went soft when scaled).
 *  - "pair": a gold heart and a pink heart with a little burst, for Matches and Messages.
 *  - "single": one pink heart on a ribbon, for Chemistry.
 */
const HEART = "M0 -6 C -4 -14, -16 -12, -16 -2 C -16 8, -4 14, 0 20 C 4 14, 16 8, 16 -2 C 16 -12, 4 -14, 0 -6 Z";

/**
 * A wrapped present with a heart on the front, drawn as vectors.
 *  - "red": red box and ribbon, gold heart (page header).
 *  - "gold": rose box with a gold ribbon (the weekly gifts card).
 */
export function GiftBoxArt({ variant = "red", rays = true, className }: { variant?: "red" | "gold"; rays?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const c =
    variant === "red"
      ? { lid: ["#F04A62", "#C0163B"], body: ["#F7697E", "#CF2147"], ribbon: ["#D8203F", "#9E0E2C"], heart: ["#FAD685", "#E3A33C"], inner: "#F2667E" }
      : { lid: ["#FBD3D8", "#F29DAA"], body: ["#FDE1E4", "#F4AEB9"], ribbon: ["#FBD77A", "#E2A438"], heart: ["#FBD77A", "#E2A438"], inner: "#EE5D77" };
  return (
    <svg viewBox="0 0 200 200" fill="none" aria-hidden className={cn("pointer-events-none select-none", className)}>
      <defs>
        {(["lid", "body", "ribbon", "heart"] as const).map((k) => (
          <linearGradient key={k} id={`${id}${k}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={c[k][0]} />
            <stop offset="1" stopColor={c[k][1]} />
          </linearGradient>
        ))}
      </defs>
      <ellipse cx="100" cy="188" rx="62" ry="7" fill="#7A1630" opacity="0.12" />
      {/* bow */}
      <path d="M100 80 C 84 46, 46 40, 50 64 C 53 80, 80 82, 100 80 Z" fill={`url(#${id}ribbon)`} />
      <path d="M100 80 C 116 46, 154 40, 150 64 C 147 80, 120 82, 100 80 Z" fill={`url(#${id}ribbon)`} />
      <path d="M100 80 C 88 58, 66 52, 62 64" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
      <path d="M92 80 C 86 92, 80 100, 72 106" stroke={`url(#${id}ribbon)`} strokeWidth="9" strokeLinecap="round" />
      <path d="M108 80 C 114 92, 120 100, 128 106" stroke={`url(#${id}ribbon)`} strokeWidth="9" strokeLinecap="round" />
      {/* body */}
      <rect x="40" y="104" width="120" height="80" rx="8" fill={`url(#${id}body)`} />
      <rect x="46" y="110" width="10" height="68" rx="5" fill="#fff" opacity="0.22" />
      <rect x="90" y="104" width="20" height="80" fill={`url(#${id}ribbon)`} />
      {/* lid */}
      <rect x="32" y="82" width="136" height="28" rx="7" fill={`url(#${id}lid)`} />
      <rect x="38" y="86" width="124" height="5" rx="2.5" fill="#fff" opacity="0.25" />
      <rect x="89" y="82" width="22" height="28" fill={`url(#${id}ribbon)`} />
      <ellipse cx="100" cy="81" rx="11" ry="8" fill={`url(#${id}ribbon)`} />
      {/* heart */}
      <g transform="translate(100 140) scale(1.5)">
        <path d={HEART} fill={`url(#${id}heart)`} />
        <path d={HEART} fill={c.inner} transform="scale(0.68) translate(0 1)" />
        <path d="M-9 -5 C -8 -9, -4 -9, -3 -7" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round" transform="scale(0.68)" />
      </g>
      {rays ? (
        <g stroke="#E9A93F" strokeWidth="4" strokeLinecap="round">
          <path d="M172 62 L186 52" />
          <path d="M176 82 L194 82" />
          <path d="M172 102 L186 112" />
        </g>
      ) : null}
    </svg>
  );
}

/** A thin hand-drawn heart on a looping line, used beside the gift box. */
export function HeartDoodle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 90 110" fill="none" aria-hidden className={cn("pointer-events-none select-none", className)}>
      <path
        d="M44 52 C 30 40, 14 30, 18 16 C 22 4, 38 6, 44 18 C 50 6, 66 4, 70 16 C 74 30, 58 40, 44 52 C 36 64, 30 80, 40 92 C 50 104, 70 100, 86 106"
        stroke="#EC8EA6"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Cupid, the friendly helper robot, for the Cupid AI header. */
export function CupidBotArt({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 240 190" fill="none" aria-hidden className={cn("pointer-events-none select-none", className)}>
      <defs>
        <linearGradient id={`${id}shell`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F7D3DB" />
        </linearGradient>
        <linearGradient id={`${id}visor`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3A1B3B" />
          <stop offset="1" stopColor="#1E0E22" />
        </linearGradient>
        <linearGradient id={`${id}heart`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2667E" />
          <stop offset="1" stopColor="#C81E45" />
        </linearGradient>
      </defs>
      {/* floating hearts */}
      <path d="M38 40 c-4 -8 -16 -6 -14 4 c1 6 9 10 14 14 c5 -4 13 -8 14 -14 c2 -10 -10 -12 -14 -4 Z" stroke="#EE8DA3" strokeWidth="2.5" />
      <path d="M200 38 c-6 -12 -24 -9 -21 6 c2 9 14 15 21 21 c7 -6 19 -12 21 -21 c3 -15 -15 -18 -21 -6 Z" stroke="#EE8DA3" strokeWidth="3" />
      <path d="M30 108 c-3 -6 -12 -4 -10 3 c1 4 6 7 10 10 c4 -3 9 -6 10 -10 c2 -7 -7 -9 -10 -3 Z" stroke="#F0A3B5" strokeWidth="2.2" />
      {/* shadow */}
      <ellipse cx="120" cy="182" rx="46" ry="6" fill="#7A1630" opacity="0.1" />
      {/* antenna */}
      <path d="M120 22 V44" stroke="#D9A3B0" strokeWidth="4" strokeLinecap="round" />
      <circle cx="120" cy="17" r="8" fill={`url(#${id}heart)`} />
      {/* ears */}
      <rect x="58" y="70" width="16" height="30" rx="8" fill="#F29BB0" />
      <rect x="166" y="70" width="16" height="30" rx="8" fill="#F29BB0" />
      {/* head */}
      <rect x="66" y="42" width="108" height="84" rx="40" fill={`url(#${id}shell)`} stroke="#F1C3CE" strokeWidth="2" />
      <rect x="80" y="58" width="80" height="52" rx="26" fill={`url(#${id}visor)`} />
      {/* happy eyes and smile */}
      <path d="M97 82 q8 -10 16 0" stroke="#FFE3EA" strokeWidth="5" strokeLinecap="round" />
      <path d="M127 82 q8 -10 16 0" stroke="#FFE3EA" strokeWidth="5" strokeLinecap="round" />
      <path d="M110 94 q10 9 20 0" stroke="#F58AA1" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="92" cy="96" rx="5" ry="3" fill="#F58AA1" opacity="0.5" />
      <ellipse cx="148" cy="96" rx="5" ry="3" fill="#F58AA1" opacity="0.5" />
      <path d="M88 64 q10 -5 22 -5" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
      {/* body */}
      <rect x="90" y="124" width="60" height="52" rx="24" fill={`url(#${id}shell)`} stroke="#F1C3CE" strokeWidth="2" />
      <path d="M120 140 c-4 -8 -16 -6 -14 4 c1 6 9 10 14 15 c5 -5 13 -9 14 -15 c2 -10 -10 -12 -14 -4 Z" fill={`url(#${id}heart)`} />
      {/* waving arm and a little sparkle */}
      <path d="M150 140 q22 -6 30 -26" stroke="#F7D3DB" strokeWidth="14" strokeLinecap="round" />
      <circle cx="182" cy="110" r="9" fill="#FFFFFF" stroke="#F1C3CE" strokeWidth="2" />
      <path d="M90 142 q-16 8 -20 22" stroke="#F7D3DB" strokeWidth="14" strokeLinecap="round" />
      <path d="M200 92 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" fill="#F2B84B" />
    </svg>
  );
}

/** A ringing bell, line-drawn, for the Notifications header. */
export function BellArt({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 120 110" fill="none" aria-hidden className={cn("pointer-events-none select-none", className)}>
      <defs>
        <linearGradient id={`${id}b`} x1="20" y1="10" x2="80" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F2B65A" />
          <stop offset="1" stopColor="#E98A4C" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id}b)`} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.18">
        <path d="M50 20 C 33 20, 24 33, 24 50 L 24 66 L 14 80 L 86 80 L 76 66 L 76 50 C 76 33, 67 20, 50 20 Z" strokeWidth="10" />
      </g>
      <g stroke={`url(#${id}b)`} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M50 12 L50 20" />
        <path d="M50 20 C 33 20, 24 33, 24 50 L 24 66 L 14 80 L 86 80 L 76 66 L 76 50 C 76 33, 67 20, 50 20 Z" />
        <path d="M40 88 C 42 96, 58 96, 60 88" />
      </g>
      <g stroke="#E2474F" strokeWidth="4" strokeLinecap="round">
        <path d="M86 6 L82 16" />
        <path d="M104 18 L92 25" />
        <path d="M106 40 L94 39" />
      </g>
    </svg>
  );
}

export function HeartArt({ variant = "pair", className }: { variant?: "pair" | "single"; className?: string }) {
  const id = useId().replace(/:/g, "");
  if (variant === "single") {
    return (
      <svg viewBox="0 0 180 125" fill="none" aria-hidden className={cn("pointer-events-none select-none", className)}>
        <defs>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="180" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#F9C9D2" stopOpacity="0.2" />
            <stop offset="0.35" stopColor="#F3A9B9" />
            <stop offset="0.7" stopColor="#EC8EA6" />
            <stop offset="1" stopColor="#F6BCC8" stopOpacity="0.25" />
          </linearGradient>
        </defs>
        <path
          d="M4 100 C 50 110, 92 102, 106 90 C 80 68, 68 46, 82 31 C 95 18, 110 25, 112 39 C 116 24, 135 17, 147 30 C 161 46, 141 72, 106 90 C 126 101, 151 108, 176 112"
          stroke={`url(#${id}s)`}
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.18"
        />
        <path
          d="M4 100 C 50 110, 92 102, 106 90 C 80 68, 68 46, 82 31 C 95 18, 110 25, 112 39 C 116 24, 135 17, 147 30 C 161 46, 141 72, 106 90 C 126 101, 151 108, 176 112"
          stroke={`url(#${id}s)`}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  const gold = "M10 132 C 52 132, 88 120, 104 106 C 66 80, 52 52, 66 36 C 80 21, 100 27, 104 44 C 109 27, 130 20, 143 34 C 158 52, 142 82, 104 106";
  const pink = "M118 126 C 136 120, 152 110, 162 102 C 134 82, 124 62, 136 50 C 147 39, 161 45, 163 57 C 168 44, 184 40, 194 50 C 207 64, 194 86, 162 102 C 184 116, 216 128, 252 132";
  return (
    <svg viewBox="0 0 260 150" fill="none" aria-hidden className={cn("pointer-events-none select-none", className)}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="140" x2="150" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E8798F" stopOpacity="0.35" />
          <stop offset="0.3" stopColor="#E88A6E" />
          <stop offset="0.65" stopColor="#E9A64C" />
          <stop offset="1" stopColor="#F0BF5E" />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="120" y1="40" x2="255" y2="140" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F4B3C1" />
          <stop offset="0.6" stopColor="#EE9AAE" />
          <stop offset="1" stopColor="#F6C1CC" stopOpacity="0.3" />
        </linearGradient>
      </defs>
      {/* burst */}
      <g stroke="#E9A93F" strokeWidth="3.4" strokeLinecap="round">
        <path d="M40 10 L48 24" />
        <path d="M18 34 L34 39" />
        <path d="M17 56 L32 54" />
      </g>
      {/* soft glow under each line */}
      <path d={pink} stroke={`url(#${id}p)`} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" opacity="0.16" />
      <path d={gold} stroke={`url(#${id}g)`} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" opacity="0.16" />
      <path d={pink} stroke={`url(#${id}p)`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d={gold} stroke={`url(#${id}g)`} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
