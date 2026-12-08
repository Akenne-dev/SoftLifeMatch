"use client";

import { Loader2, Minus, Move, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/primitives";

/** Covers are 3:1 (like Twitter/X). On computers the middle 5:1 band shows. */
const RATIO = 3;
const DESKTOP_RATIO = 5;
const OUT_WIDTH = 1500;

type View = { zoom: number; x: number; y: number };

/**
 * Lets someone position and zoom their cover picture before it is uploaded, so nothing important is cut off.
 * Positions are kept in "frame widths" so they don't depend on the screen size.
 */
export function CoverCropper({ file, onCancel, onSave }: { file: File; onCancel: () => void; onSave: (cropped: File) => Promise<void> }) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const frame = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const [aspect, setAspect] = useState<number | null>(null);
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  const height = 1 / RATIO;
  const baseWidth = aspect ? Math.max(1, height * aspect) : 1;
  const width = baseWidth * view.zoom;
  const imgHeight = aspect ? width / aspect : height;

  const clamp = (v: View): View => {
    const w = baseWidth * v.zoom;
    const h = aspect ? w / aspect : height;
    return { zoom: v.zoom, x: Math.min(0, Math.max(1 - w, v.x)), y: Math.min(0, Math.max(height - h, v.y)) };
  };

  function onLoaded() {
    const el = img.current!;
    const a = el.naturalWidth / el.naturalHeight;
    setAspect(a);
    const w = Math.max(1, height * a);
    const h = w / a;
    setView({ zoom: 1, x: (1 - w) / 2, y: (height - h) / 2 });
  }

  function zoomTo(zoom: number) {
    const z = Math.min(3, Math.max(1, zoom));
    // Keep the middle of the frame on the same spot of the picture.
    const cx = (0.5 - view.x) / width;
    const cy = (height / 2 - view.y) / imgHeight;
    const w = baseWidth * z;
    const h = aspect ? w / aspect : height;
    setView(clamp({ zoom: z, x: 0.5 - cx * w, y: height / 2 - cy * h }));
  }

  async function save() {
    const el = img.current;
    if (!el || !aspect) return;
    const perUnit = el.naturalWidth / width; // image pixels per frame width
    const sx = -view.x * perUnit;
    const sy = -view.y * perUnit;
    const sw = perUnit;
    const sh = height * perUnit;
    const outW = Math.round(Math.min(OUT_WIDTH, sw));
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = Math.round(outW / RATIO);
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(el, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) return;
    setSaving(true);
    try {
      await onSave(new File([blob], "cover.jpg", { type: "image/jpeg" }));
    } finally {
      setSaving(false);
    }
  }

  const band = (1 - RATIO / DESKTOP_RATIO) / 2;

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onCancel()}>
      <DialogContent title="Position your cover picture" description="Drag the picture to move it and use the slider to zoom. The whole frame shows on phones; computers show the part between the lines." className="max-w-2xl">
        <div
          ref={frame}
          role="img"
          aria-label="Cover picture preview"
          className="relative w-full cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-ink/10 active:cursor-grabbing"
          style={{ aspectRatio: `${RATIO} / 1` }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { px: e.clientX, py: e.clientY, x: view.x, y: view.y };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            const w = frame.current?.clientWidth;
            if (!d || !w) return;
            setView(clamp({ zoom: view.zoom, x: d.x + (e.clientX - d.px) / w, y: d.y + (e.clientY - d.py) / w }));
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file */}
          <img
            ref={img}
            src={url}
            alt=""
            draggable={false}
            onLoad={onLoaded}
            className="pointer-events-none absolute max-w-none"
            style={{ width: `${width * 100}%`, left: `${view.x * 100}%`, top: `${view.y * RATIO * 100}%` }}
          />
          <span aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-white/80" style={{ top: `${band * 100}%` }} />
          <span aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-white/80" style={{ bottom: `${band * 100}%` }} />
          <span aria-hidden className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-xs font-semibold text-white">
            <Move className="size-3.5" /> Drag to move
          </span>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button type="button" aria-label="Zoom out" onClick={() => zoomTo(view.zoom - 0.2)} className="grid size-9 place-items-center rounded-full border border-ink/15 text-ink hover:bg-ink/5">
            <Minus className="size-4" />
          </button>
          <input type="range" min={1} max={3} step={0.01} value={view.zoom} onChange={(e) => zoomTo(Number(e.target.value))} aria-label="Zoom" className="h-2 flex-1 accent-[var(--color-accent-strong)]" />
          <button type="button" aria-label="Zoom in" onClick={() => zoomTo(view.zoom + 0.2)} className="grid size-9 place-items-center rounded-full border border-ink/15 text-ink hover:bg-ink/5">
            <Plus className="size-4" />
          </button>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button variant="accent" onClick={save} disabled={saving || !aspect}>
            {saving ? <Loader2 className="animate-spin" /> : null} Save cover
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
