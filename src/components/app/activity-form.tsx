"use client";

import { ImagePlus, Loader2, ShieldCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useClient, useMutation, useQuery } from "urql";
import { PageHeader } from "@/components/app/common";
import { CityField } from "@/components/app/location-fields";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Card, Chip, ErrorNotice, Field, Input, NativeSelect, Textarea } from "@/components/ui/primitives";
import { errorMessage, fieldErrors } from "@/graphql/client";
import { ActivityCategoriesQuery, CreateActivityMutation, UpdateActivityMutation } from "@/graphql/documents/connect";
import { RemoveActivityImageMutation, SetActivityImageMutation } from "@/graphql/documents/events";
import { uploadFile } from "@/lib/upload";
import type { ActivityIntention } from "@/graphql/generated/graphql";
import { activityInputSchema } from "@/lib/validation";

export interface ActivityFormValues {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt?: string | null;
  areaLabel: string;
  city: string;
  maxParticipants: number;
  intention: ActivityIntention;
  imageUrl?: string | null;
}

/** Starting values for a new plan, e.g. when going together to a public event. */
export type ActivityPrefill = Partial<Omit<ActivityFormValues, "id">>;

const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Post a new activity, or edit one you host. */
export function ActivityForm({ activity, prefill, event }: { activity?: ActivityFormValues; prefill?: ActivityPrefill; event?: { id: string; title: string } }) {
  const seed = activity ?? prefill;
  const start = seed?.startsAt ? new Date(seed.startsAt) : null;
  const router = useRouter();
  const client = useClient();
  const [, setImage] = useMutation(SetActivityImageMutation);
  const [, removeImage] = useMutation(RemoveActivityImageMutation);
  const [cover, setCover] = useState<File | null>(null);
  const [dropCover, setDropCover] = useState(false);
  const coverInput = useRef<HTMLInputElement>(null);
  const coverPreview = useMemo(() => (cover ? URL.createObjectURL(cover) : null), [cover]);
  const [{ data }] = useQuery({ query: ActivityCategoriesQuery });
  const [createState, create] = useMutation(CreateActivityMutation);
  const [updateState, update] = useMutation(UpdateActivityMutation);
  const state = activity ? updateState : createState;
  const [categoryId, setCategoryId] = useState(seed?.categoryId ?? "");
  const [title, setTitle] = useState(seed?.title ?? "");
  const [description, setDescription] = useState(seed?.description ?? "");
  const [date, setDate] = useState(start ? localDate(start) : "");
  const [time, setTime] = useState(start ? localTime(start) : "18:00");
  const [hours, setHours] = useState(start && seed?.endsAt ? String(Math.max(1, Math.round((new Date(seed.endsAt).getTime() - start.getTime()) / 3_600_000))) : "3");
  const [areaLabel, setAreaLabel] = useState(seed?.areaLabel ?? "");
  const [cityChoice, setCity] = useState<string | null>(seed?.city ?? null);
  const [max, setMax] = useState(String(seed?.maxParticipants ?? 8));
  const [intention, setIntention] = useState<ActivityIntention>(seed?.intention ?? "FRIENDSHIP");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const city = cityChoice ?? data?.me?.profile?.city ?? "";
  const countryCode = data?.me?.profile?.countryCode ?? "NG";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const startsAt = date ? new Date(`${date}T${time}`).toISOString() : "";
    const endsAt = startsAt ? new Date(new Date(startsAt).getTime() + Number(hours) * 3_600_000).toISOString() : null;
    const input = { categoryId, title, description, startsAt, endsAt, areaLabel, city, maxParticipants: Number(max), intention };
    const parsed = activityInputSchema.safeParse(input);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[i.path.join(".")] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    const res = activity ? await update({ id: activity.id, input }) : await create({ input: { ...input, externalEventId: event?.id ?? null } });
    if (res.error) {
      setErrors(fieldErrors(res.error));
      return;
    }
    const savedId = "createActivity" in res.data! ? res.data.createActivity.id : res.data!.updateActivity.id;
    // The plan is saved. A picture problem shouldn't lose it, so say so and carry on.
    try {
      if (cover) {
        const token = await uploadFile(client, cover, "ACTIVITY_IMAGE");
        const done = await setImage({ activityId: savedId, uploadToken: token });
        if (done.error) throw new Error(errorMessage(done.error));
      } else if (dropCover && activity?.imageUrl) {
        await removeImage({ activityId: savedId });
      }
    } catch (e) {
      toast.error(`Saved, but the cover picture didn't upload: ${(e as Error).message}`);
    }
    toast.success(activity ? "Activity updated. Guests have been notified." : "Activity created! People can now request to join.");
    if (!activity) {
      // Next keeps this page's state alive after navigating away, so clear it to
      // avoid reopening a filled form (and publishing the same activity twice).
      setTitle("");
      setDescription("");
      setDate("");
      setAreaLabel("");
      setCategoryId("");
    }
    router.replace(`/app/activities/${savedId}`);
  }

  return (
    <div className="mx-auto max-w-3xl" data-mode="FRIENDSHIP">
      <PageHeader eyebrow="Activities" title={activity ? "Edit activity" : event ? "Find people to go with" : "Post an activity"} description="Bring people together around something you love. You'll approve everyone who joins." />
      {event ? (
        <p className="mb-5 rounded-2xl bg-accent-soft p-4 text-sm text-ink">
          You&apos;re planning to go together to <strong>{event.title}</strong>. This is your own group plan: the event stays with its organiser, and SoftLifeMatch doesn&apos;t sell tickets for it. Everyone you approve chooses to join.
        </p>
      ) : null}
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Card className="space-y-4 p-5">
          <p className="font-semibold text-ink">Category</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Category">
            {data?.activityCategories.map((c) => (
              <Chip key={c.id} selected={categoryId === c.id} onClick={() => setCategoryId(c.id)} role="radio" aria-checked={categoryId === c.id}>
                <Icon name={c.icon} /> {c.name}
              </Chip>
            ))}
          </div>
          {errors.categoryId ? <p className="text-sm text-danger">Choose a category</p> : null}
          <Field label="Title" error={errors.title}>
            {(p) => <Input {...p} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sunday brunch & board games" />}
          </Field>
          <Field label="What's the plan?" error={errors.description} hint="What you'll do, what to bring, who it's for.">
            {(p) => <Textarea {...p} rows={5} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />}
          </Field>
        </Card>

        <Card className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
          <Field label="Date" error={errors.startsAt}>
            {(p) => <Input {...p} type="date" min={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} />}
          </Field>
          <Field label="Start time">{(p) => <Input {...p} type="time" value={time} onChange={(e) => setTime(e.target.value)} />}</Field>
          <Field label="Duration (hours)" error={errors.endsAt}>
            {(p) => <Input {...p} type="number" min={1} max={24} value={hours} onChange={(e) => setHours(e.target.value)} />}
          </Field>
          <Field label="Area or neighbourhood" error={errors.areaLabel} hint="e.g. “Lekki Phase 1”. No exact addresses." className="sm:col-span-2">
            {(p) => <Input {...p} maxLength={120} value={areaLabel} onChange={(e) => setAreaLabel(e.target.value)} />}
          </Field>
          <CityField countryCode={countryCode} value={city} onChange={setCity} error={errors.city} />
          <Field label="Max people (including you)" error={errors.maxParticipants}>
            {(p) => <Input {...p} type="number" min={2} max={50} value={max} onChange={(e) => setMax(e.target.value)} />}
          </Field>
          <Field label="Who's it for?" className="sm:col-span-2">
            {(p) => (
              <NativeSelect {...p} value={intention} onChange={(e) => setIntention(e.target.value as ActivityIntention)}>
                <option value="FRIENDSHIP">Friendship: making friends</option>
                <option value="OPEN">Open to both: friends or dates</option>
                {data?.me?.profile?.datingEnabled ? <option value="DATING">Dating: meeting potential partners</option> : null}
              </NativeSelect>
            )}
          </Field>
        </Card>

        <Card className="space-y-3 p-5">
          <p className="font-semibold text-ink">Cover picture (optional)</p>
          <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { setCover(e.target.files?.[0] ?? null); setDropCover(false); }} />
          {coverPreview || (activity?.imageUrl && !dropCover) ? (
            <div className="relative overflow-hidden rounded-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, or a signed private URL */}
              <img src={coverPreview ?? activity!.imageUrl!} alt="Cover picture preview" className="aspect-[16/7] w-full object-cover" />
              <button type="button" aria-label="Remove the cover picture" onClick={() => { setCover(null); setDropCover(true); }} className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-surface/90 text-ink shadow-soft">
                <X className="size-4" />
              </button>
            </div>
          ) : null}
          <Button type="button" variant="soft" onClick={() => coverInput.current?.click()}>
            <ImagePlus /> {coverPreview || (activity?.imageUrl && !dropCover) ? "Choose a different picture" : "Add a cover picture"}
          </Button>
        </Card>

        <p className="flex items-start gap-2 rounded-2xl bg-mint p-4 text-sm text-mint-deep">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" /> Choose a busy public venue, agree on the exact meeting point in the group chat, and remind guests about safety check-ins.
        </p>
        {state.error && !Object.keys(fieldErrors(state.error)).length ? <ErrorNotice message={errorMessage(state.error)} /> : null}
        <Button type="submit" variant="accent" size="lg" disabled={state.fetching}>
          {state.fetching ? <Loader2 className="animate-spin" /> : null} {activity ? "Save changes" : "Publish activity"}
        </Button>
      </form>
    </div>
  );
}
