import { Heart, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** What everyone sees on a profile: its likes and how many gifts it has received. */
export function ProfileTotals({ likes, gifts, like }: { likes: number; gifts: number; like?: { liked: boolean; busy: boolean; onToggle: () => void } }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <dl className="theme-ivory flex divide-x divide-ink/12 rounded-2xl">
        <div className="flex flex-col-reverse px-5 py-2.5 text-center">
          <dt className="text-xs font-semibold text-ink-muted">{likes === 1 ? "Profile like" : "Profile likes"}</dt>
          <dd className="font-display text-xl font-extrabold text-ink" data-testid="like-count">
            <span aria-hidden>❤️ </span>
            {likes}
          </dd>
        </div>
        <div className="flex flex-col-reverse px-5 py-2.5 text-center">
          <dt className="text-xs font-semibold text-ink-muted">{gifts === 1 ? "Gift received" : "Gifts received"}</dt>
          <dd className="font-display text-xl font-extrabold text-ink" data-testid="gift-count">
            <span aria-hidden>🎁 </span>
            {gifts}
          </dd>
        </div>
      </dl>
      {like ? (
        <Button variant={like.liked ? "coral" : "outline"} onClick={like.onToggle} disabled={like.busy} aria-pressed={like.liked}>
          {like.busy ? <Loader2 className="animate-spin" /> : <Heart className={like.liked ? "fill-current" : undefined} />} {like.liked ? "Profile liked" : "Like profile"}
        </Button>
      ) : null}
    </div>
  );
}
