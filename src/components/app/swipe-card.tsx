"use client";

import { motion, useMotionValue, useTransform, MotionConfig } from "motion/react";
import { useRef, useSyncExternalStore, type ReactNode } from "react";

const THRESHOLD = 110;

/** The same width at which the layout becomes the desktop one. */
const WIDE = "(min-width: 1024px)";
const watchWide = (change: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const readWide = () => window.matchMedia(WIDE).matches;

/** On narrow screens, drag a card right to like, left to pass. The buttons on the card do the same. */
function SwipeCardInner({ children, onLike, onPass, disabled }: { children: ReactNode; onLike?: () => void; onPass: () => void; disabled?: boolean }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-12, 12]);
  const likeOpacity = useTransform(x, [30, THRESHOLD], [0, 1]);
  const passOpacity = useTransform(x, [-THRESHOLD, -30], [1, 0]);
  const dragged = useRef(false);
  const wide = useSyncExternalStore(watchWide, readWide, () => false);
  const draggable = !disabled && !wide;

  return (
    <motion.div
      data-testid="swipe-card"
      // Links and pictures must not start the browser's own drag, which would cancel the swipe.
      className="relative select-none max-lg:cursor-grab max-lg:active:cursor-grabbing [&_a]:[-webkit-user-drag:none] [&_img]:pointer-events-none"
      style={{ x, rotate }}
      drag={draggable ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onPointerDownCapture={() => (dragged.current = false)}
      // Letting go of a swipe over the photo must not also open the profile.
      onClickCapture={(event) => {
        if (!dragged.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={(_event, info) => {
        if (info.offset.x > THRESHOLD) onLike?.();
        else if (info.offset.x < -THRESHOLD) onPass();
      }}
    >
      {children}
      {onLike ? (
        <motion.span aria-hidden style={{ opacity: likeOpacity }} className="pointer-events-none absolute left-5 top-5 z-10 -rotate-12 rounded-xl border-4 border-[#93e4c0] bg-black/50 px-4 py-1 font-display text-3xl font-black uppercase text-[#93e4c0]">
          Like
        </motion.span>
      ) : null}
      <motion.span aria-hidden style={{ opacity: passOpacity }} className="pointer-events-none absolute right-5 top-5 z-10 rotate-12 rounded-xl border-4 border-[#ffa3a8] bg-black/50 px-4 py-1 font-display text-3xl font-black uppercase text-[#ffa3a8]">
        Pass
      </motion.span>
    </motion.div>
  );
}

/** Honours the device's "reduce motion" setting. */
export function SwipeCard(props: Parameters<typeof SwipeCardInner>[0]) {
  return (
    <MotionConfig reducedMotion="user">
      <SwipeCardInner {...props} />
    </MotionConfig>
  );
}
