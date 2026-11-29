"use client";

import { useState } from "react";

/**
 * Single-series bar chart (daily sign-ups). One validated hue (#6A4BD4 passes
 * lightness, chroma and ≥3:1 contrast on the card surface), thin bars with 4px
 * rounded data-ends on the baseline, 2px gaps, recessive axis, per-bar hover/focus
 * tooltip, and a table view so the data is never visual-only. No legend: the
 * title names the single series.
 */
export function SignupsChart({ data }: { data: { date: string; count: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((s, d) => s + d.count, 0);
  const label = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <figure>
      <div className="flex items-baseline justify-between gap-3">
        <figcaption className="font-display font-bold text-plum">New sign-ups per day (last 14 days)</figcaption>
        <button type="button" className="text-xs font-semibold text-plum-muted underline-offset-4 hover:underline" onClick={() => setShowTable((s) => !s)} aria-expanded={showTable}>
          {showTable ? "Show chart" : "Show table"}
        </button>
      </div>
      <p className="text-sm text-plum-muted">{total} total</p>
      {showTable ? (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-plum-muted">
              <th className="py-1 font-semibold">Date</th>
              <th className="py-1 text-right font-semibold">Sign-ups</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.date} className="border-t border-plum/8 text-plum">
                <td className="py-1">{label(d.date)}</td>
                <td className="py-1 text-right tabular-nums">{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative mt-4">
          <div className="flex h-40 items-end gap-[2px] border-b border-plum/15" role="list" aria-label="Daily sign-ups">
            {data.map((d, i) => (
              <div
                key={d.date}
                role="listitem"
                tabIndex={0}
                aria-label={`${label(d.date)}: ${d.count} sign-ups`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="group relative flex h-full flex-1 items-end justify-center outline-none"
              >
                <div
                  className="w-full max-w-6 rounded-t-[4px] transition-opacity"
                  style={{ height: `${Math.max(d.count ? 3 : 0, (d.count / max) * 100)}%`, background: "#6A4BD4", opacity: active === null || active === i ? 1 : 0.45 }}
                />
                {active === i ? (
                  <div className="pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-xl bg-plum px-2.5 py-1.5 text-xs text-cream shadow-lift">
                    <span className="font-semibold">{label(d.date)}</span> · {d.count} {d.count === 1 ? "sign-up" : "sign-ups"}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-plum-muted">
            <span>{data[0] ? label(data[0].date) : ""}</span>
            <span>{data.at(-1) ? label(data.at(-1)!.date) : ""}</span>
          </div>
        </div>
      )}
    </figure>
  );
}
