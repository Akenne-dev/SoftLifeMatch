"use client";

import { Bot, Eye, Flag, ImagePlus, Loader2, Mic, Save, Smile, Trash2, Trophy } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useClient, useMutation, useQuery } from "urql";
import { PageHeader, TrustBadges } from "@/components/app/common";
import { CityField, CountryField } from "@/components/app/location-fields";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ProfileArt } from "@/components/ui/profile-art";
import { Card, CardBody, CardHeader, Chip, ErrorNotice, Field, Input, NativeSelect, Progress, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import {
  GenerateBioMutation,
  HideComplimentMutation,
  MyProfileQuery,
  RemoveProfilePhotoMutation,
  SetIntentionsMutation,
  SetInterestsMutation,
  SetVoiceIntroMutation,
  UpdateProfileMutation,
  UploadProfilePhotoMutation,
  UpsertPromptsMutation,
} from "@/graphql/documents/engage";
import type { CommunicationStyle, Gender, Intention, MyProfileQuery as MyProfileData } from "@/graphql/generated/graphql";
import {
  COMMUNICATION_LABEL,
  COMMUNICATION_STYLES,
  CORE_VALUE_LABEL,
  ENERGY_LEVELS,
  GENDER_LABEL,
  GENDERS,
  INTENTION_INFO,
  INTENTIONS,
  LIFESTYLE_FIELDS,
  LOVE_LANGUAGE_LABEL,
  type LifestyleKey,
} from "@/lib/constants";
import { uploadFile } from "@/lib/upload";
import { cn } from "@/lib/utils";

export default function MyProfilePage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: MyProfileQuery });
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-[70vh]" />;
  const p = data?.me?.profile;
  if (!data?.me || !p) return null;
  return <ProfileEditor key={p.id} data={data} p={p} refetch={() => refetch({ requestPolicy: "network-only" })} />;
}

type MyProfile = NonNullable<NonNullable<MyProfileData["me"]>["profile"]>;

/** Edit form; state initialises from props once per profile (keyed), so no effect is needed. */
function ProfileEditor({ data, p, refetch }: { data: MyProfileData; p: MyProfile; refetch: () => void }) {
  const client = useClient();
  const [saveState, updateProfile] = useMutation(UpdateProfileMutation);
  const [intentState, setIntentions] = useMutation(SetIntentionsMutation);
  const [interestState, setInterests] = useMutation(SetInterestsMutation);
  const [promptState, upsertPrompts] = useMutation(UpsertPromptsMutation);
  const [, uploadPhoto] = useMutation(UploadProfilePhotoMutation);
  const [, removePhoto] = useMutation(RemoveProfilePhotoMutation);
  const [, setVoiceIntro] = useMutation(SetVoiceIntroMutation);
  const voiceRef = useRef<HTMLInputElement>(null);
  const [bioState, genBio] = useMutation(GenerateBioMutation);
  const [, hideCompliment] = useMutation(HideComplimentMutation);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [bioIdeas, setBioIdeas] = useState<string[]>([]);
  // Notifications deep-link here with ?tab=compliments.
  const requestedTab = useSearchParams().get("tab");
  const [tab, setTab] = useState(requestedTab === "compliments" || requestedTab === "achievements" ? requestedTab : "edit");
  const [form, setForm] = useState(() => ({
    displayName: p.displayName,
    bio: p.bio ?? "",
    countryCode: p.countryCode,
    city: p.city ?? "",
    gender: (p.gender ?? "") as Gender | "",
    pronouns: p.pronouns ?? "",
    occupation: p.occupation ?? "",
    education: p.education ?? "",
    communicationStyle: (p.communicationStyle ?? "") as CommunicationStyle | "",
    loveLanguages: p.loveLanguages,
    coreValues: p.coreValues,
    lifestyle: Object.fromEntries(p.lifestyle.map((l) => [l.key, l.value])) as Record<string, string>,
  }));
  const [intentions, setIntentionList] = useState<Intention[]>(p.intentions);
  const [energy, setEnergy] = useState<number[]>(p.energyLevels);
  const [interestIds, setInterestIds] = useState<string[]>(p.interests.map((i) => i.id));
  const [prompts, setPrompts] = useState<Record<string, string>>(() => Object.fromEntries(p.prompts.map((pr) => [pr.key, pr.answer])));

  const grouped = useMemo(() => {
    const map = new Map<string, { id: string; name: string; icon: string }[]>();
    for (const i of data.interests) map.set(i.category, [...(map.get(i.category) ?? []), i]);
    return [...map.entries()];
  }, [data]);

  const completion = data.me!.profileCompletion;

  async function onVoice(file: File | null) {
    try {
      setUploading(true);
      const uploadToken = file ? await uploadFile(client, file, "VOICE_INTRO") : null;
      const res = await setVoiceIntro({ uploadToken });
      if (res.error) throw new Error(errorMessage(res.error));
      toast.success(file ? "Voice intro saved" : "Voice intro removed");
      refetch();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  const toggle = <T,>(list: T[], item: T, max = Number.POSITIVE_INFINITY) => (list.includes(item) ? list.filter((x) => x !== item) : list.length >= max ? list : [...list, item]);

  async function saveBasics() {
    const res = await updateProfile({
      input: {
        displayName: form.displayName,
        bio: form.bio || null,
        countryCode: form.countryCode,
        city: form.city.trim() || null,
        gender: form.gender || null,
        pronouns: form.pronouns || null,
        occupation: form.occupation || null,
        education: form.education || null,
        communicationStyle: form.communicationStyle || null,
        loveLanguages: form.loveLanguages,
        coreValues: form.coreValues,
        lifestyle: Object.entries(form.lifestyle)
          .filter(([, v]) => v)
          .map(([key, value]) => ({ key, value })),
      },
    });
    if (res.error) toast.error(errorMessage(res.error));
    else {
      toast.success("Profile saved");
      refetch();
    }
  }

  async function onPhoto(file: File) {
    try {
      setUploading(true);
      const token = await uploadFile(client, file, "PROFILE_PHOTO");
      const res = await uploadPhoto({ uploadToken: token });
      if (res.error) throw new Error(errorMessage(res.error));
      toast.success("Photo added");
      refetch();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Your profile"
        title={p.displayName}
        description="Choose what you share. Your email, phone, birthday and exact location are never shown."
        actions={
          <Button asChild variant="outline">
            <Link href={`/app/profile/${p.id}`}>
              <Eye /> Preview
            </Link>
          </Button>
        }
      />
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <p className="font-display font-bold text-plum">{completion.percent}% complete</p>
            <TrustBadges verified={p.isPhotoVerified} demo={p.isDemo} />
          </div>
          {completion.missing.length ? <p className="text-sm text-plum-muted">Next: {completion.missing.slice(0, 3).join(" · ")}</p> : null}
        </div>
        <Progress value={completion.percent} className="mt-3" label="Profile completion" />
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="edit">Edit</TabsTrigger>
          <TabsTrigger value="achievements">Achievements</TabsTrigger>
          <TabsTrigger value="compliments">Compliments ({data.myCompliments.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="edit" className="mt-5 space-y-6">
          <Card>
            <CardHeader title="Photos" description="Up to 6. JPG, PNG or WebP up to 8 MB. Photos can be reported and removed by moderators." />
            <CardBody>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {p.photos.map((ph) => (
                  <div key={ph.id} className="group relative">
                    <ProfileArt seed={ph.avatarSeed} name={p.displayName} photoUrl={ph.url} className="aspect-[3/4] w-full text-lg" />
                    <button
                      className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-full bg-white/90 text-danger opacity-0 shadow transition group-hover:opacity-100 focus:opacity-100"
                      aria-label="Remove photo"
                      onClick={async () => {
                        const res = await removePhoto({ photoId: ph.id });
                        if (res.error) toast.error(errorMessage(res.error));
                        else refetch();
                      }}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
                {p.photos.length < 6 ? (
                  <button onClick={() => fileRef.current?.click()} disabled={uploading} className="grid aspect-[3/4] place-items-center rounded-[var(--radius-card)] border-2 border-dashed border-plum/20 text-plum-muted transition hover:border-accent hover:text-accent-ink">
                    {uploading ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
                    <span className="sr-only">Add photo</span>
                  </button>
                ) : null}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && onPhoto(e.target.files[0])} />
              {p.photos.length === 0 ? <p className="mt-2 text-sm text-plum-muted">Without a photo, we show generated artwork instead.</p> : null}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Voice introduction" description="A short hello in your own voice. MP3, M4A, OGG or WebM audio, up to 5 MB." />
            <CardBody className="flex flex-wrap items-center gap-3">
              {p.voiceIntroUrl ? <audio controls src={p.voiceIntroUrl} className="max-w-full" /> : null}
              <input ref={voiceRef} type="file" accept="audio/webm,audio/mpeg,audio/mp4,audio/ogg" hidden onChange={(e) => e.target.files?.[0] && onVoice(e.target.files[0])} />
              <Button variant="soft" disabled={uploading} onClick={() => voiceRef.current?.click()}>
                <Mic /> {p.voiceIntroUrl ? "Replace" : "Upload voice intro"}
              </Button>
              {p.voiceIntroUrl ? (
                <Button variant="ghost" disabled={uploading} onClick={() => onVoice(null)}>
                  Remove
                </Button>
              ) : null}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="About you" />
            <CardBody className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Display name">{(f) => <Input {...f} maxLength={40} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />}</Field>
                <CountryField value={form.countryCode} onChange={(countryCode) => setForm({ ...form, countryCode, city: "" })} />
                <CityField countryCode={form.countryCode} value={form.city} onChange={(city) => setForm({ ...form, city })} />
                <Field label="Gender">
                  {(f) => (
                    <NativeSelect {...f} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as Gender | "" })}>
                      <option value="">Prefer not to say</option>
                      {GENDERS.map((g) => (
                        <option key={g} value={g}>
                          {GENDER_LABEL[g]}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </Field>
                <Field label="Pronouns">{(f) => <Input {...f} maxLength={30} value={form.pronouns} onChange={(e) => setForm({ ...form, pronouns: e.target.value })} />}</Field>
                <Field label="Work">{(f) => <Input {...f} maxLength={80} value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} />}</Field>
                <Field label="Education">{(f) => <Input {...f} maxLength={80} value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} />}</Field>
              </div>
              <Field label="Bio" hint={`${form.bio.length}/500`}>
                {(f) => <Textarea {...f} rows={4} maxLength={500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />}
              </Field>
              <div>
                <Button
                  size="sm"
                  variant="soft"
                  disabled={bioState.fetching}
                  onClick={async () => {
                    const res = await genBio({ input: { currentBio: form.bio || null, tone: "warm" } });
                    if (res.error) toast.error(errorMessage(res.error));
                    else setBioIdeas(res.data!.generateBioSuggestions.suggestions);
                  }}
                >
                  {bioState.fetching ? <Loader2 className="animate-spin" /> : <Bot />} Bio ideas from Cupid
                </Button>
                {bioIdeas.length ? (
                  <div className="mt-2 space-y-2">
                    {bioIdeas.map((b) => (
                      <button key={b} onClick={() => setForm({ ...form, bio: b.slice(0, 500) })} className="block w-full rounded-xl bg-cream p-3 text-left text-sm text-plum hover:bg-accent-soft">
                        {b}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <Field label="Preferred way to keep in touch">
                {(f) => (
                  <NativeSelect {...f} value={form.communicationStyle} onChange={(e) => setForm({ ...form, communicationStyle: e.target.value as CommunicationStyle | "" })}>
                    <option value="">Choose…</option>
                    {COMMUNICATION_STYLES.map((c) => (
                      <option key={c} value={c}>
                        {COMMUNICATION_LABEL[c]}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
              <div>
                <p className="text-sm font-semibold text-plum">Love languages (up to 3)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(LOVE_LANGUAGE_LABEL).map(([k, v]) => (
                    <Chip key={k} selected={form.loveLanguages.includes(k)} onClick={() => setForm({ ...form, loveLanguages: toggle(form.loveLanguages, k, 3) })}>
                      {v}
                    </Chip>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-plum">Values (up to 5)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(CORE_VALUE_LABEL).map(([k, v]) => (
                    <Chip key={k} selected={form.coreValues.includes(k)} onClick={() => setForm({ ...form, coreValues: toggle(form.coreValues, k, 5) })}>
                      {v}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {(Object.keys(LIFESTYLE_FIELDS) as LifestyleKey[]).map((k) => (
                  <Field key={k} label={LIFESTYLE_FIELDS[k].label}>
                    {(f) => (
                      <NativeSelect {...f} value={form.lifestyle[k] ?? ""} onChange={(e) => setForm({ ...form, lifestyle: { ...form.lifestyle, [k]: e.target.value } })}>
                        <option value="">Prefer not to say</option>
                        {LIFESTYLE_FIELDS[k].options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </NativeSelect>
                    )}
                  </Field>
                ))}
              </div>
              <Button variant="accent" onClick={saveBasics} disabled={saveState.fetching}>
                {saveState.fetching ? <Loader2 className="animate-spin" /> : <Save />} Save
              </Button>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="What you're looking for" description="Shown on your profile so people know your intentions up front." />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {INTENTIONS.map((i) => (
                  <Chip key={i} selected={intentions.includes(i)} onClick={() => setIntentionList(toggle(intentions, i))}>
                    {INTENTION_INFO[i].label}
                  </Chip>
                ))}
              </div>
              <p className="text-sm font-semibold text-plum">Connection energy (up to 4)</p>
              <div className="flex flex-wrap gap-2">
                {ENERGY_LEVELS.map((e) => (
                  <Chip key={e.level} selected={energy.includes(e.level)} onClick={() => setEnergy(toggle(energy, e.level, 4))} title={e.description}>
                    {e.level}. {e.label}
                  </Chip>
                ))}
              </div>
              <Button
                variant="accent"
                disabled={intentState.fetching || intentions.length === 0}
                onClick={async () => {
                  const res = await setIntentions({ intentions, energyLevels: energy });
                  if (res.error) toast.error(errorMessage(res.error));
                  else toast.success("Intentions updated");
                }}
              >
                <Save /> Save intentions
              </Button>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Interests" description={`${interestIds.length} selected. Pick at least 3.`} />
            <CardBody className="space-y-4">
              {grouped.map(([cat, list]) => (
                <div key={cat}>
                  <p className="text-xs font-bold text-plum-muted">{cat}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {list.map((i) => (
                      <Chip key={i.id} selected={interestIds.includes(i.id)} onClick={() => setInterestIds(toggle(interestIds, i.id))}>
                        <Icon name={i.icon} /> {i.name}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))}
              <Button
                variant="accent"
                disabled={interestState.fetching || interestIds.length < 3}
                onClick={async () => {
                  const res = await setInterests({ interestIds });
                  if (res.error) toast.error(errorMessage(res.error));
                  else toast.success("Interests updated");
                }}
              >
                <Save /> Save interests
              </Button>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Prompts" description="Answer as many as you like." />
            <CardBody className="space-y-3">
              {data.profilePromptCatalogue.map((pr) => {
                return (
                  <Field key={pr.key} label={pr.prompt}>
                    {(f) => <Input {...f} maxLength={300} value={prompts[pr.key] ?? ""} onChange={(e) => setPrompts({ ...prompts, [pr.key]: e.target.value })} />}
                  </Field>
                );
              })}
              <Button
                variant="accent"
                disabled={promptState.fetching}
                onClick={async () => {
                  const res = await upsertPrompts({ prompts: Object.entries(prompts).filter(([, v]) => v.trim()).map(([key, answer]) => ({ key, answer })) });
                  if (res.error) toast.error(errorMessage(res.error));
                  else toast.success("Prompts saved");
                }}
              >
                <Save /> Save prompts
              </Button>
            </CardBody>
          </Card>
        </TabsContent>

        <TabsContent value="achievements" className="mt-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.myAchievements.map((a) => (
              <Card key={a.key} className={cn("p-4", !a.earned && "opacity-80")}>
                <div className="flex items-center gap-3">
                  <span className={cn("grid size-11 place-items-center rounded-xl", a.earned ? "bg-accent-strong text-white" : "bg-plum/6 text-plum-muted")}>
                    <Icon name={a.icon} className="size-5" />
                  </span>
                  <div>
                    <p className="font-display font-bold text-plum">{a.title}</p>
                    <p className="text-xs text-plum-muted">{a.description}</p>
                  </div>
                </div>
                <Progress value={(a.progress / a.target) * 100} className="mt-3" label={a.title} />
                <p className="mt-1 text-right text-xs text-plum-muted">{a.earned ? "Earned" : `${a.progress}/${a.target}`}</p>
              </Card>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-plum-muted">
            <Trophy className="size-4" /> Achievements are just for fun. They never unlock access to people.
          </p>
        </TabsContent>

        <TabsContent value="compliments" className="mt-5">
          {data.myCompliments.length ? (
            <ul className="space-y-2">
              {data.myCompliments.map((c) => (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-soft">
                  <Smile className="size-5 text-accent-strong" />
                  <p className="flex-1 text-plum">“{c.body}”</p>
                  <Button size="sm" variant="ghost" onClick={async () => { await hideCompliment({ id: c.id, report: false }); refetch(); }}>
                    Hide
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Report compliment" onClick={async () => { await hideCompliment({ id: c.id, report: true }); toast.success("Reported and hidden"); refetch(); }}>
                    <Flag />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-plum-muted">No compliments yet. They&apos;re anonymous to you, but not to our safety team.</p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
