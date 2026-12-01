import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The top of the landing page follows two fixed designs. Each is laid out in its
 * design file's own pixel coordinates and scales with the width available, so the
 * proportions hold on every screen. These helpers do the conversion.
 */
export function scaleFor(designWidth: number, originX = 0, originY = 0) {
  /** A length from the design. */
  const u = (px: number) => `${((px / designWidth) * 100).toFixed(3)}cqw`;
  /** Position and size of a box, measured from the design's section. */
  const at = (x: number, y: number, w?: number, h?: number): CSSProperties => ({
    position: "absolute",
    left: u(x - originX),
    top: u(y - originY),
    ...(w === undefined ? null : { width: u(w) }),
    ...(h === undefined ? null : { height: u(h) }),
  });
  /** Font size and line height. */
  const type = (size: number, line = size * 1.35): CSSProperties => ({ fontSize: u(size), lineHeight: u(line) });
  return { u, at, type };
}

export function Photo({ name, alt, style, className, sizes = "40vw", priority }: { name: string; alt: string; style?: CSSProperties; className?: string; sizes?: string; priority?: boolean }) {
  return (
    <span className={cn("block overflow-hidden", className)} style={style}>
      <Image src={`/images/landing/${name}.webp`} alt={alt} fill sizes={sizes} preload={priority} className="object-cover" />
    </span>
  );
}

/** The little hand-drawn marks scattered around the designs. */
export function Sparks({ style, className }: { style: CSSProperties; className?: string }) {
  return (
    <svg viewBox="0 0 36 40" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" className={className} style={style} aria-hidden>
      <path d="M5 31l11 2M10 17l10 8M24 5l2 13" />
    </svg>
  );
}

export function DoodleHeart({ style, className, weight = 2 }: { style: CSSProperties; className?: string; weight?: number }) {
  return (
    <svg viewBox="0 0 32 30" fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden>
      <path d="M16 27C9 22 3 17 3 10.500C3 6 6 3 10 3c3 0 5 2 6 4.500C17 5 19.500 3 22.500 3 26.500 3 29.500 6.500 29 11c-.6 6-6.500 11-13 16z" />
    </svg>
  );
}

/** Names and faces in the designs are examples, and say so. */
export function SampleNote({ style, children = "Sample profiles. Photos are not members." }: { style?: CSSProperties; children?: ReactNode }) {
  return (
    <p className="whitespace-nowrap text-white/60" style={style}>
      {children}
    </p>
  );
}
