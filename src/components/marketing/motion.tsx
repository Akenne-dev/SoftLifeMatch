import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Scroll reveal and floating effects in pure CSS (see globals.css).
 *
 * Content is visible by default: the animation is only an enhancement, applied
 * when the browser supports scroll-driven animations AND the visitor hasn't
 * asked for reduced motion. Nothing is ever server-rendered hidden, so the
 * page works without JavaScript and needs no client code.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string; delay?: number }) {
  return <div className={cn("reveal", className)}>{children}</div>;
}

export function Floating({ children, className, delay = 0, distance = 10 }: { children: ReactNode; className?: string; delay?: number; distance?: number }) {
  return (
    <div className={cn("floating", className)} style={{ "--float-distance": `${-distance}px`, animationDelay: `${delay}s` } as CSSProperties}>
      {children}
    </div>
  );
}
