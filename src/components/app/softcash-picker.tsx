"use client";

import { Loader2, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery } from "urql";
import { VerifiedTick } from "@/components/app/common";
import { SoftCashSender } from "@/components/app/softcash-sender";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Dialog, DialogContent, EmptyState, Input } from "@/components/ui/primitives";
import { SoftCashPeopleQuery } from "@/graphql/documents/softcash";

type Person = { id: string; displayName: string; avatarSeed: string; isPhotoVerified: boolean; city?: string | null; photos: { id: string; url?: string | null }[] };

/** Choose who to dash. People you're connected with (dating or friends) come first, then everybody else. */
export function SoftCashPicker({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  const [target, setTarget] = useState<{ person: Person; mode: "DATING" | "FRIENDSHIP" | null } | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const [{ data, fetching }] = useQuery({ query: SoftCashPeopleQuery, variables: { search: term || null }, pause: !open, requestPolicy: "cache-and-network" });

  const connections = (data?.myMatches.nodes ?? [])
    .filter((m) => m.otherProfile && (!term || m.otherProfile.displayName.toLowerCase().includes(term.toLowerCase())))
    .map((m) => ({ person: m.otherProfile as Person, mode: m.mode as "DATING" | "FRIENDSHIP" }));
  const connectedIds = new Set(connections.map((c) => c.person.id));
  const others = (data?.searchMembers.nodes ?? []).filter((p) => !connectedIds.has(p.id)).map((person) => ({ person: person as Person, mode: null }));

  const row = ({ person, mode }: { person: Person; mode: "DATING" | "FRIENDSHIP" | null }) => (
    <li key={person.id}>
      <button type="button" onClick={() => { setTarget({ person, mode }); onOpenChange(false); }} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-canvas">
        <Avatar seed={person.avatarSeed} name={person.displayName} photoUrl={person.photos[0]?.url} size={40} verified={person.isPhotoVerified} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink">
            {person.displayName} <VerifiedTick verified={person.isPhotoVerified} />
          </span>
          {person.city ? <span className="block truncate text-xs text-ink-muted">{person.city}</span> : null}
        </span>
        {mode ? <Badge tone={mode === "DATING" ? "coral" : "mint"}>{mode === "DATING" ? "Dating" : "Friends"}</Badge> : null}
      </button>
    </li>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent title="Who are you dashing?" description="Your dating matches and friends come first. Anybody can get a dash.">
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
              <Input aria-label="Search members" className="pl-9" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name…" autoFocus />
            </div>
            <div className="max-h-[50vh] space-y-3 overflow-y-auto">
              {fetching && !data ? <p className="flex items-center gap-2 text-sm text-ink-muted"><Loader2 className="size-4 animate-spin" /> Loading…</p> : null}
              {connections.length ? (
                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-ink-muted">Your connections</p>
                  <ul>{connections.map(row)}</ul>
                </div>
              ) : null}
              {others.length ? (
                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-ink-muted">Everyone else</p>
                  <ul>{others.map(row)}</ul>
                </div>
              ) : null}
              {data && !connections.length && !others.length ? <EmptyState icon={<Search />} title="Nobody found" body="Try another name." /> : null}
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {target ? <SoftCashSender key={target.person.id} open onOpenChange={(o) => { if (!o) setTarget(null); }} recipient={{ id: target.person.id, name: target.person.displayName }} mode={target.mode} /> : null}
    </>
  );
}
