"use client";

import { AnimatePresence, motion, useReducedMotion, MotionConfig } from "motion/react";
import { useEffect } from "react";

export interface Burst {
  /** The gift message, so the same one isn't played twice in a row. */
  id: string;
  emoji: string;
  title: string;
}

const DURATION_MS = 2500;

/** Fixed positions (percentages and timings), so every burst is lively but predictable. */
const PIECES = Array.from({ length: 24 }, (_, i) => ({
  left: (i * 37 + 7) % 100,
  delay: ((i * 13) % 24) / 40,
  size: 1.6 + ((i * 7) % 5) * 0.45,
  drift: ((i % 7) - 3) * 14,
  spin: ((i % 5) - 2) * 25,
}));

/** A 2.5-second celebration over the chat when a gift arrives: many of the gift floating up, and one large in the middle. */
function GiftBurstInner({ burst, onDone }: { burst: Burst | null; onDone: () => void }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!burst) return;
    const timer = setTimeout(onDone, DURATION_MS);
    return () => clearTimeout(timer);
  }, [burst, onDone]);

  return (
    <AnimatePresence mode="wait">
      {burst ? (
        <motion.div key={burst.id} data-testid="gift-burst" className="pointer-events-none fixed inset-0 z-40 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} role="status">
          {reduce
            ? null
            : PIECES.map((p, i) => (
                <motion.span
                  key={i}
                  aria-hidden
                  className="absolute bottom-0 leading-none"
                  style={{ left: `${p.left}%`, fontSize: `${p.size}rem` }}
                  initial={{ y: 60, x: 0, opacity: 0, rotate: 0 }}
                  animate={{ y: "-95vh", x: p.drift, opacity: [0, 1, 1, 0], rotate: p.spin }}
                  transition={{ duration: 1.6, delay: p.delay, ease: "easeOut" }}
                >
                  {burst.emoji}
                </motion.span>
              ))}
          <div className="absolute inset-0 grid place-items-center p-6">
            <motion.div
              className="theme-ivory flex flex-col items-center rounded-[var(--radius-panel)] px-10 py-7 text-center shadow-lift"
              initial={reduce ? false : { scale: 0.3, y: 40 }}
              animate={{ scale: 1, y: 0 }}
              exit={reduce ? undefined : { scale: 0.7, opacity: 0 }}
              transition={{ type: "spring", bounce: 0.55, duration: 0.7 }}
            >
              <motion.span aria-hidden className="text-8xl leading-none" animate={reduce ? undefined : { scale: [1, 1.2, 1], rotate: [0, -8, 8, 0] }} transition={{ duration: 1.1, delay: 0.35, repeat: 2, repeatDelay: 0.15 }}>
                {burst.emoji}
              </motion.span>
              <p className="mt-4 font-display text-xl font-extrabold text-ink">{burst.title}</p>
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Honours the device's "reduce motion" setting. */
export function GiftBurst(props: Parameters<typeof GiftBurstInner>[0]) {
  return (
    <MotionConfig reducedMotion="user">
      <GiftBurstInner {...props} />
    </MotionConfig>
  );
}
