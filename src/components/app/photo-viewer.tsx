"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useState } from "react";
import { sized } from "@/lib/media";
import { cn } from "@/lib/utils";

export interface ViewerPhoto {
  url: string;
  alt: string;
}

/**
 * A picture shown on its own, full screen: tap a profile photo or cover to see it larger. It shows nothing
 * else from the profile and has no download button. Arrow keys (or the arrows) move between a person's photos.
 */
export function PhotoViewer({ photos, start = 0, onClose }: { photos: ViewerPhoto[]; start?: number; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const count = photos.length;
  const photo = photos[index];

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") setIndex((i) => Math.min(count - 1, i + 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count]);

  if (!photo) return null;
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/90 data-[state=open]:animate-[pop_0.2s]" />
        <DialogPrimitive.Content aria-describedby={undefined} className="fixed inset-0 z-[60] flex flex-col items-center justify-center p-3 focus:outline-none sm:p-8" onClick={onClose}>
          <DialogPrimitive.Title className="sr-only">{photo.alt}</DialogPrimitive.Title>
          {/* eslint-disable-next-line @next/next/no-img-element -- signed, private media URLs aren't compatible with the image optimiser */}
          <img
            src={sized(photo.url, 1280)}
            alt={photo.alt}
            decoding="async"
            draggable={false}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
            className="max-h-[85dvh] max-w-full select-none rounded-xl object-contain shadow-lift"
          />
          {count > 1 ? (
            <>
              <p className="mt-3 text-sm font-semibold text-white/80" aria-live="polite">
                {index + 1} / {count}
              </p>
              <button
                type="button"
                aria-label="Previous photo"
                disabled={index === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex(index - 1);
                }}
                className={cn("absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25 sm:left-6", index === 0 && "pointer-events-none opacity-30")}
              >
                <ChevronLeft className="size-6" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                disabled={index === count - 1}
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex(index + 1);
                }}
                className={cn("absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25 sm:right-6", index === count - 1 && "pointer-events-none opacity-30")}
              >
                <ChevronRight className="size-6" />
              </button>
            </>
          ) : null}
          <DialogPrimitive.Close asChild>
            <button type="button" aria-label="Close photo" className="absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25 sm:right-6 sm:top-6">
              <X className="size-6" />
            </button>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
