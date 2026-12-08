import { cn } from "@/lib/utils";

/** A tiny fixed pseudo-random sequence, so the skyline is the same on the server and in the browser. */
function seq(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

type Tower = { x: number; w: number; h: number; windows: { x: number; y: number }[] };

function towers(from: number, to: number, seed: number, tall: number): Tower[] {
  const r = seq(seed);
  const list: Tower[] = [];
  for (let x = from; x < to; ) {
    const w = 18 + Math.round(r() * 30);
    const h = 26 + Math.round(r() * tall);
    const windows: { x: number; y: number }[] = [];
    for (let wy = 196 - h + 6; wy < 186; wy += 9) for (let wx = x + 4; wx < x + w - 4; wx += 7) if (r() > 0.62) windows.push({ x: wx, y: wy });
    list.push({ x, w, h, windows });
    x += w + Math.round(r() * 6);
  }
  return list;
}

const FAR = towers(0, 1200, 7, 50);
const NEAR = [...towers(0, 560, 11, 95), ...towers(930, 1200, 23, 80)];
const CABLES = [575, 620, 665, 710, 755, 885, 930, 975, 1020, 1065];

/** The profile cover: a Lagos-style sunset over the water with a cable-stayed bridge, drawn as vectors so it stays sharp. */
export function ProfileCover({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 240" preserveAspectRatio="xMidYMid slice" aria-hidden className={cn("block select-none", className)}>
      <defs>
        <linearGradient id="pc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4E2456" />
          <stop offset="0.35" stopColor="#A9466D" />
          <stop offset="0.62" stopColor="#EC7E6C" />
          <stop offset="0.8" stopColor="#F8B77A" />
        </linearGradient>
        <radialGradient id="pc-sun" cx="0.68" cy="0.78" r="0.35">
          <stop offset="0" stopColor="#FFE3A8" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#FFC27E" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFC27E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pc-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8E4466" />
          <stop offset="1" stopColor="#3E1C3F" />
        </linearGradient>
      </defs>
      <rect width="1200" height="240" fill="url(#pc-sky)" />
      <rect width="1200" height="240" fill="url(#pc-sun)" />
      <g fill="#FBD3C4" opacity="0.28">
        <ellipse cx="180" cy="60" rx="150" ry="10" />
        <ellipse cx="420" cy="40" rx="120" ry="8" />
        <ellipse cx="960" cy="55" rx="170" ry="11" />
        <ellipse cx="700" cy="95" rx="110" ry="6" />
      </g>
      <circle cx="816" cy="176" r="26" fill="#FFE6B0" opacity="0.9" />
      {/* far skyline */}
      <g fill="#8A3F67" opacity="0.55">
        {FAR.map((t) => (
          <rect key={t.x} x={t.x} y={196 - t.h * 0.7} width={t.w} height={t.h * 0.7} />
        ))}
      </g>
      {/* water */}
      <rect y="194" width="1200" height="46" fill="url(#pc-water)" />
      <g stroke="#FFD29A" strokeLinecap="round" opacity="0.55">
        <path d="M760 204 H870" strokeWidth="2" />
        <path d="M775 214 H850" strokeWidth="1.6" />
        <path d="M790 224 H835" strokeWidth="1.3" />
        <path d="M120 210 H190 M300 220 H350 M1000 214 H1060" strokeWidth="1" opacity="0.5" />
      </g>
      {/* near skyline */}
      <g fill="#3B1A3C">
        {NEAR.map((t) => (
          <rect key={t.x} x={t.x} y={196 - t.h} width={t.w} height={t.h} />
        ))}
      </g>
      <g fill="#FFC982" opacity="0.75">
        {NEAR.flatMap((t) => t.windows.map((w) => <rect key={`${w.x}-${w.y}`} x={w.x} y={w.y} width="2.6" height="3.2" />))}
      </g>
      {/* bridge */}
      <g stroke="#2F1430" strokeLinecap="round">
        {CABLES.map((x) => (
          <path key={x} d={`M820 ${x < 820 ? 62 : 66} L${x} 184`} strokeWidth="1.1" opacity="0.9" />
        ))}
        <path d="M806 196 L816 44 L824 44 L834 196" fill="#2F1430" strokeWidth="2" />
        <path d="M470 186 C 640 180, 1000 180, 1200 186" fill="none" strokeWidth="5" />
      </g>
      <g fill="#FFD98F">
        {Array.from({ length: 24 }, (_, i) => (
          <circle key={i} cx={480 + i * 30} cy={182.5 - Math.sin((i / 23) * Math.PI) * 2} r="1.6" />
        ))}
      </g>
    </svg>
  );
}
