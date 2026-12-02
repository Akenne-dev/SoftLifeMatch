"use client";

import { Reply } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const TRIGGER = 56;
const MAX = 76;

/**
 * Drag a chat message to the right to answer it, as in WhatsApp. It only reacts
 * to a mostly sideways touch, so scrolling the conversation still works.
 */
export function SwipeToReply({ onReply, disabled, className, children }: { onReply: () => void; disabled?: boolean; className?: string; children: ReactNode }) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; locked: "x" | "y" | null } | null>(null);

  function onTouchStart(e: React.TouchEvent) {
    if (disabled) return;
    const t = e.touches[0]!;
    start.current = { x: t.clientX, y: t.clientY, locked: null };
  }

  function onTouchMove(e: React.TouchEvent) {
    const s = start.current;
    if (!s) return;
    const t = e.touches[0]!;
    const moveX = t.clientX - s.x;
    const moveY = t.clientY - s.y;
    if (!s.locked) {
      if (Math.abs(moveX) < 8 && Math.abs(moveY) < 8) return;
      s.locked = Math.abs(moveX) > Math.abs(moveY) * 1.4 && moveX > 0 ? "x" : "y";
    }
    if (s.locked !== "x") return;
    setDragging(true);
    // Resistance: the message follows the finger less and less.
    setDx(Math.min(MAX, moveX * 0.7));
  }

  function end() {
    const fired = dx >= TRIGGER;
    start.current = null;
    setDragging(false);
    setDx(0);
    if (fired) {
      try {
        navigator.vibrate?.(12);
      } catch {
        // Not every phone allows it.
      }
      onReply();
    }
  }

  return (
    <div className={cn("relative", className)} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={end} onTouchCancel={end} style={{ touchAction: "pan-y" }}>
      <span
        aria-hidden
        className="absolute left-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-ink/10 text-ink transition-opacity"
        style={{ opacity: Math.min(1, dx / TRIGGER), transform: `translateY(-50%) scale(${dx >= TRIGGER ? 1.15 : 0.85})` }}
      >
        <Reply className="size-4" />
      </span>
      <div style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dragging ? "none" : "transform 180ms ease" }}>{children}</div>
    </div>
  );
}
