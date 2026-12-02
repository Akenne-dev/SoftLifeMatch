"use client";

import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useQuery } from "urql";
import { MyPhotoStrikesQuery } from "@/graphql/documents/trust";
import { timeAgo } from "@/lib/utils";

/** Shown to a member who has had photos removed for breaking the rules. */
export function PhotoStrikesNotice() {
  const [{ data }] = useQuery({ query: MyPhotoStrikesQuery, requestPolicy: "cache-and-network" });
  const s = data?.myPhotoStrikes;
  if (!s || s.count === 0) return null;
  const left = s.limit - s.count;
  return (
    <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4">
      <p className="flex items-center gap-2 font-display font-bold text-danger">
        <ShieldAlert className="size-5" /> Photo strikes: {s.count} of {s.limit}
      </p>
      <p className="mt-1 text-sm text-ink">
        {left > 0 ? `${left === 1 ? "One more strike" : `${left} more strikes`} and your account will be banned. ` : "Your account has been banned. "}
        Only upload clear photos of yourself that follow the{" "}
        <Link href="/community-guidelines" className="font-semibold underline">
          community guidelines
        </Link>
        .
      </p>
      <ul className="mt-2 space-y-1 text-sm text-ink-muted">
        {s.items.map((i, n) => (
          <li key={i.id}>
            Strike {n + 1}: {i.label}
            {i.note ? ` (${i.note})` : ""} · {timeAgo(i.createdAt)} ago
          </li>
        ))}
      </ul>
    </div>
  );
}
