"use client";

import { Flag, Loader2, MessageCircle, Plus, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { ReportDialog, SectionTitle } from "@/components/app/common";
import { CityField } from "@/components/app/location-fields";
import { Button } from "@/components/ui/button";
import { Icon, TONE_CLASSES } from "@/components/ui/icon";
import { Card, ConfirmDialog, Dialog, DialogContent, EmptyState, ErrorNotice, Field, Input, NativeSelect, Textarea } from "@/components/ui/primitives";
import { errorMessage, fieldErrors } from "@/graphql/client";
import { CreateCommunityMutation, DeleteCommunityMutation, JoinCommunityMutation, LeaveCommunityMutation, ReportCommunityMutation } from "@/graphql/documents/connect";
import type { ActivitiesQuery } from "@/graphql/generated/graphql";
import { cn } from "@/lib/utils";

type Community = ActivitiesQuery["discoverCommunities"][number];
type Category = ActivitiesQuery["activityCategories"][number];

/** Communities that members create themselves, each with its own group chat. */
export function Communities({ communities, categories, countryCode, onChanged, narrow = false }: { communities: Community[]; categories: Category[]; countryCode: string; onChanged: () => void; narrow?: boolean }) {
  const [createState, create] = useMutation(CreateCommunityMutation);
  const [joinState, join] = useMutation(JoinCommunityMutation);
  const [, leave] = useMutation(LeaveCommunityMutation);
  const [deleteState, remove] = useMutation(DeleteCommunityMutation);
  const [reportState, report] = useMutation(ReportCommunityMutation);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Community | null>(null);
  const [reporting, setReporting] = useState<Community | null>(null);
  const [form, setForm] = useState({ name: "", description: "", city: "", categoryId: "" });
  const errors = fieldErrors(createState.error);
  const touches = { additionalTypenames: ["Community"] };

  const startButton = (
    <Button variant="accent" size="sm" onClick={() => setCreating(true)}>
      <Plus /> Start a community
    </Button>
  );

  return (
    <section>
      <SectionTitle action={startButton}>Communities</SectionTitle>
      {communities.length === 0 ? (
        <EmptyState icon={<Users />} title="No communities yet" body="Start the first one and invite people who enjoy the same things." action={startButton} />
      ) : (
        <div className={cn("grid grid-cols-1 gap-3", !narrow && "sm:grid-cols-2 lg:grid-cols-3")}>
          {communities.map((c) => (
            <Card key={c.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <span className={cn("grid size-10 place-items-center rounded-xl", TONE_CLASSES[c.category?.tone ?? "lavender"])}>
                  <Icon name={c.category?.icon ?? "users"} className="size-5" />
                </span>
                {c.isMine ? (
                  <Button size="icon-sm" variant="ghost" className="text-danger" aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)}>
                    <Trash2 />
                  </Button>
                ) : (
                  <Button size="icon-sm" variant="ghost" aria-label={`Report ${c.name}`} onClick={() => setReporting(c)}>
                    <Flag />
                  </Button>
                )}
              </div>
              <p className="mt-3 break-words font-display font-bold text-ink">{c.name}</p>
              <p className="mt-1 line-clamp-3 flex-1 break-words text-sm text-ink-muted">{c.description}</p>
              <p className="mt-2 text-xs text-ink-muted">
                {c.creator ? `Started by ${c.isMine ? "you" : c.creator.displayName}` : "Community"}
                {c.city ? ` · ${c.city}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-xs font-semibold text-ink-muted">
                  <Users className="size-3.5" /> {c.memberCount} {c.memberCount === 1 ? "member" : "members"}
                </span>
                <span className="flex gap-2">
                  {c.isMember && c.conversationId ? (
                    <Button asChild size="sm" variant="accent">
                      <Link href={`/app/messages/${c.conversationId}`}>
                        <MessageCircle /> Chat
                      </Link>
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant={c.isMember ? "outline" : "soft"}
                    disabled={joinState.fetching}
                    onClick={async () => {
                      const res = c.isMember ? await leave({ communityId: c.id }, touches) : await join({ communityId: c.id }, touches);
                      if (res.error) toast.error(errorMessage(res.error));
                      else onChanged();
                    }}
                  >
                    {c.isMember ? "Leave" : "Join"}
                  </Button>
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent title="Start a community" description="Everyone who joins can talk in its group chat.">
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await create({ input: { name: form.name, description: form.description, city: form.city || null, categoryId: form.categoryId || null } }, touches);
              if (res.error) return;
              toast.success("Community created");
              setCreating(false);
              setForm({ name: "", description: "", city: "", categoryId: "" });
              onChanged();
            }}
          >
            <Field label="Name" error={errors.name}>{(p) => <Input {...p} required minLength={3} maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
            <Field label="What is it about?" error={errors.description}>
              {(p) => <Textarea {...p} required minLength={10} maxLength={500} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
            </Field>
            <Field label="Category">
              {(p) => (
                <NativeSelect {...p} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  <option value="">Anything</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <CityField countryCode={countryCode} value={form.city} onChange={(city) => setForm((f) => ({ ...f, city }))} anyLabel="Everywhere" />
            {createState.error ? <ErrorNotice message={errorMessage(createState.error)} /> : null}
            <Button type="submit" variant="accent" className="w-full" disabled={createState.fetching}>
              {createState.fetching ? <Loader2 className="animate-spin" /> : <Plus />} Create community
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "community"}?`}
        description="The community and its group chat are removed for everyone."
        confirmLabel="Delete"
        busy={deleteState.fetching}
        onConfirm={async () => {
          if (!deleting) return;
          const res = await remove({ communityId: deleting.id }, touches);
          if (res.error) return toast.error(errorMessage(res.error));
          setDeleting(null);
          onChanged();
        }}
      />
      <ReportDialog
        open={Boolean(reporting)}
        onOpenChange={(o) => !o && setReporting(null)}
        title={`Report ${reporting?.name ?? "community"}`}
        busy={reportState.fetching}
        onSubmit={async (reason, details) => {
          if (!reporting) return;
          const res = await report({ communityId: reporting.id, reason, details: details || null });
          if (res.error) return toast.error(errorMessage(res.error));
          toast.success("Thanks. Our trust & safety team will review this.");
          setReporting(null);
        }}
      />
    </section>
  );
}
