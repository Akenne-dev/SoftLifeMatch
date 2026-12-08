"use client";

import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const BARS = [3, 5, 8, 4, 10, 14, 9, 6, 12, 16, 11, 7, 13, 9, 5, 11, 15, 10, 6, 12, 8, 14, 9, 5, 10, 7, 12, 6, 4, 8, 5, 3];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A small voice-note player: play button, waveform that fills as it plays, and the time. */
export function VoicePlayer({ url, name, className }: { url: string; name: string; className?: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  // Recordings straight from a browser often don't say how long they are; jumping far ahead makes the browser work it out.
  const probing = useRef(false);
  const readLength = (el: HTMLAudioElement) => {
    if (Number.isFinite(el.duration) && el.duration > 0) setLength(el.duration);
    else if (el.duration === Infinity && !probing.current) {
      probing.current = true;
      el.currentTime = 1e7;
    }
  };
  const progress = length ? time / length : 0;

  return (
    <div className={cn("flex items-center gap-3 rounded-full bg-accent-soft/70 py-2 pl-2 pr-5", className)}>
      <audio
        ref={audio}
        src={url}
        preload="metadata"
        onLoadedMetadata={(e) => readLength(e.currentTarget)}
        onDurationChange={(e) => readLength(e.currentTarget)}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (probing.current && Number.isFinite(el.duration)) {
            probing.current = false;
            setLength(el.duration);
            el.currentTime = 0;
            return;
          }
          setTime(el.currentTime);
        }}
        onError={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setTime(0);
        }}
      />
      <button
        type="button"
        aria-label={playing ? `Pause ${name}'s voice intro` : `Play ${name}'s voice intro`}
        onClick={() => {
          const el = audio.current;
          if (!el) return;
          if (playing) return el.pause();
          if (probing.current) {
            probing.current = false;
            el.currentTime = 0;
          }
          el.play().catch(() => toast.error("This voice note couldn't play. Check your volume or try again in a moment."));
        }}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-strong text-white shadow-soft transition hover:brightness-110"
      >
        {playing ? <Pause className="size-4 fill-current" /> : <Play className="ml-0.5 size-4 fill-current" />}
      </button>
      <span aria-hidden className="flex h-6 min-w-0 flex-1 items-center gap-[2px] overflow-hidden">
        {BARS.map((h, i) => (
          <span key={i} className={cn("w-[3px] shrink-0 rounded-full", i / BARS.length < progress ? "bg-accent-strong" : "bg-accent-strong/35")} style={{ height: h + 4 }} />
        ))}
      </span>
      <span className="shrink-0 text-xs tabular-nums text-ink-muted">
        {clock(time)} / {clock(length)}
      </span>
    </div>
  );
}
