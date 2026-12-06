"use client";

import { BadgeCheck, Camera, CheckCircle2, Clock, Loader2, Phone, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useClient, useMutation, useQuery } from "urql";
import { PageHeader } from "@/components/app/common";
import { PushSettings } from "@/components/app/push-settings";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Card, CardBody, CardHeader, Chip, ConfirmDialog, ErrorNotice, Field, Input, NativeSelect, Skeleton, Switch } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { RequestEmailVerificationMutation, RequestPhoneVerificationMutation, VerifyPhoneMutation } from "@/graphql/documents/account";
import { LogoutButton } from "@/components/app/logout-button";
import { useShell } from "@/components/app/shell";
import {
  CancelCheckinMutation,
  ConfirmCheckinMutation,
  DeleteAccountMutation,
  RequestPhotoVerificationMutation,
  SetEmailNotificationsMutation,
  ScheduleCheckinMutation,
  SettingsQuery,
  SubmitPhotoVerificationMutation,
  UnblockUserMutation,
  UpdatePreferencesMutation,
  UpdatePrivacyMutation,
} from "@/graphql/documents/trust";
import type { ConnectionMode, Gender, Intention, PrivacySettingsInput, SettingsQuery as SettingsData } from "@/graphql/generated/graphql";
import { GENDER_LABEL, GENDERS, INTENTION_INFO, INTENTIONS } from "@/lib/constants";
import { uploadFile } from "@/lib/upload";
import { formatDateTime } from "@/lib/utils";

type Pref = NonNullable<SettingsData["me"]>["preferences"][number];

function PreferencesEditor({ pref, onSaved }: { pref: Pref; onSaved: () => void }) {
  const [state, save] = useMutation(UpdatePreferencesMutation);
  const [v, setV] = useState(pref);
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  return (
    <div className="space-y-4 rounded-2xl border border-ink/8 p-4" data-mode={pref.mode}>
      <div className="flex items-center justify-between">
        <p className="font-display font-bold text-ink">{pref.mode === "DATING" ? "Dating" : "Friendship & activities"}</p>
        <Switch checked={v.discoverable} onCheckedChange={(d) => setV({ ...v, discoverable: d })} aria-label={`Discoverable in ${pref.mode.toLowerCase()} mode`} />
      </div>
      <p className="text-sm text-ink-muted">{v.discoverable ? "You can be discovered in this mode." : "Hidden from discovery in this mode. Existing connections stay."}</p>
      <div className="flex items-center gap-2">
        <Input type="number" min={18} max={100} aria-label="Minimum age" value={v.minAge} onChange={(e) => setV({ ...v, minAge: Number(e.target.value) })} className="w-24" />
        <span className="text-ink-muted">to</span>
        <Input type="number" min={18} max={100} aria-label="Maximum age" value={v.maxAge} onChange={(e) => setV({ ...v, maxAge: Number(e.target.value) })} className="w-24" />
        <span className="text-sm text-ink-muted">years</span>
      </div>
      <div>
        <p className="text-sm font-semibold text-ink">Show me</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {GENDERS.map((g) => (
            <Chip key={g} selected={v.genders.includes(g)} onClick={() => setV({ ...v, genders: toggle<Gender>(v.genders, g) })}>
              {GENDER_LABEL[g]}
            </Chip>
          ))}
        </div>
        <p className="mt-1 text-xs text-ink-muted">{v.genders.length ? "The people you choose are shown first." : "Everyone."}</p>
      </div>
      {pref.mode === "DATING" ? (
        <div>
          <p className="text-sm font-semibold text-ink">Show these first</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {INTENTIONS.filter((i) => INTENTION_INFO[i].family !== "platonic").map((i) => (
              <Chip key={i} selected={v.acceptableIntentions.includes(i)} onClick={() => setV({ ...v, acceptableIntentions: toggle<Intention>(v.acceptableIntentions, i) })}>
                {INTENTION_INFO[i].short}
              </Chip>
            ))}
          </div>
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Max distance (km)" hint="Leave empty for no limit.">
          {(p) => <Input {...p} type="number" min={1} max={20000} value={v.maxDistanceKm ?? ""} onChange={(e) => setV({ ...v, maxDistanceKm: e.target.value ? Number(e.target.value) : null })} />}
        </Field>
        <div className="flex items-end pb-2">
          <Switch checked={v.sameCountryOnly} onCheckedChange={(c) => setV({ ...v, sameCountryOnly: c })} label="Same country only" />
        </div>
      </div>
      <Button
        variant="accent"
        size="sm"
        disabled={state.fetching}
        onClick={async () => {
          const res = await save({
            input: { mode: v.mode as ConnectionMode, discoverable: v.discoverable, minAge: v.minAge, maxAge: v.maxAge, genders: v.genders, maxDistanceKm: v.maxDistanceKm, sameCountryOnly: v.sameCountryOnly, acceptableIntentions: v.acceptableIntentions },
          });
          if (res.error) toast.error(errorMessage(res.error));
          else {
            toast.success("Preferences saved");
            onSaved();
          }
        }}
      >
        {state.fetching ? <Loader2 className="animate-spin" /> : null} Save
      </Button>
    </div>
  );
}

export default function SettingsPage() {
  const client = useClient();
  const [{ data, fetching, error }, refetch] = useQuery({ query: SettingsQuery });
  const [, updatePrivacy] = useMutation(UpdatePrivacyMutation);
  const [, setEmailNotifications] = useMutation(SetEmailNotificationsMutation);
  const [, unblock] = useMutation(UnblockUserMutation);
  const [delState, deleteAccount] = useMutation(DeleteAccountMutation);
  const { config } = useShell();
  const [checkinState, schedule] = useMutation(ScheduleCheckinMutation);
  const [, confirmCheckin] = useMutation(ConfirmCheckinMutation);
  const [, cancelCheckin] = useMutation(CancelCheckinMutation);
  const [emailState, requestEmail] = useMutation(RequestEmailVerificationMutation);
  const [phoneReqState, requestPhone] = useMutation(RequestPhoneVerificationMutation);
  const [phoneVerState, verifyPhone] = useMutation(VerifyPhoneMutation);
  const [, requestPhoto] = useMutation(RequestPhotoVerificationMutation);
  const [photoState, submitPhoto] = useMutation(SubmitPhotoVerificationMutation);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [phoneSent, setPhoneSent] = useState<string | null>(null);
  const [checkin, setCheckin] = useState({ label: "", date: "", time: "20:00", contactName: "", contactEmail: "" });
  const selfieRef = useRef<HTMLInputElement>(null);
  const [uploadingSelfie, setUploadingSelfie] = useState(false);
  const reload = () => refetch({ requestPolicy: "network-only" });
  const loaded = Boolean(data?.me);

  // Sections render after the data arrives, so jump to #safety / #preferences then.
  useEffect(() => {
    if (loaded && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [loaded]);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={reload} />;
  if (fetching && !data) return <Skeleton className="h-[70vh]" />;
  const me = data?.me;
  if (!me) return null;
  const privacy = me.privacy;
  const verification = data.myVerification[0];

  async function setPrivacy(input: PrivacySettingsInput) {
    const res = await updatePrivacy({ input });
    if (res.error) toast.error(errorMessage(res.error));
    else reload();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Settings & safety"
        description="Control who sees what, how you're discovered, and how you stay safe."
        actions={
          <Button asChild variant="outline">
            <a href="#account">
              <Trash2 /> Delete account
            </a>
          </Button>
        }
      />

      <PushSettings />

      <Card>
        <CardHeader title="Email notifications" description="We also send your notifications to your email, like when someone likes your profile or sends you SoftCash. We never send more than 15 a day." />
        <CardBody>
          <Switch
            checked={me.emailNotifications}
            onCheckedChange={async (on) => {
              const res = await setEmailNotifications({ enabled: on });
              if (res.error) toast.error(errorMessage(res.error));
              else {
                toast.success(on ? "Email notifications are on" : "Email notifications are off");
                reload();
              }
            }}
            label="Email me my notifications"
          />
        </CardBody>
      </Card>

      <Card id="verification">
        <CardHeader title="Verification" description="Verified badges appear only after verification actually succeeds." />
        <CardBody className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-ink">Email</p>
              <p className="text-sm text-ink-muted">{me.email}</p>
            </div>
            {me.emailVerified ? (
              <Badge tone="mint">
                <CheckCircle2 /> Confirmed
              </Badge>
            ) : (
              <Button
                size="sm"
                variant="soft"
                disabled={emailState.fetching}
                onClick={async () => {
                  const res = await requestEmail({});
                  const r = res.data?.requestEmailVerification;
                  if (res.error) toast.error(errorMessage(res.error));
                  else if (r) toast(r.message);
                }}
              >
                Send confirmation link
              </Button>
            )}
          </div>
          {config.smsConfigured || me.phoneVerified ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 font-semibold text-ink">
                  <Phone className="size-4" /> Phone number
                </p>
                <p className="text-sm text-ink-muted">{me.phone ?? "Not added. Used for account security, never shown on your profile."}</p>
              </div>
              {me.phoneVerified ? (
                <Badge tone="mint">
                  <CheckCircle2 /> Verified
                </Badge>
              ) : null}
            </div>
            {!me.phoneVerified ? (
              phoneSent ? (
                <div className="flex flex-wrap gap-2">
                  <Input aria-label="Verification code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" className="w-40" />
                  <Button
                    variant="accent"
                    disabled={code.length !== 6 || phoneVerState.fetching}
                    onClick={async () => {
                      const res = await verifyPhone({ code });
                      if (res.error) toast.error(errorMessage(res.error));
                      else {
                        toast.success("Phone verified");
                        setPhoneSent(null);
                        reload();
                      }
                    }}
                  >
                    Verify
                  </Button>
                  <p className="w-full text-xs text-ink-muted">{phoneSent}</p>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Input aria-label="Phone number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 123 4567 or +44…" className="w-56" />
                  <Button
                    variant="soft"
                    disabled={!phone || phoneReqState.fetching}
                    onClick={async () => {
                      const res = await requestPhone({ phone });
                      const r = res.data?.requestPhoneVerification;
                      if (res.error) toast.error(errorMessage(res.error));
                      else if (r?.delivered) setPhoneSent(r.message);
                      else if (r) toast(r.message);
                    }}
                  >
                    Send code
                  </Button>
                </div>
              )
            ) : null}
          </div>
          ) : null}
          <div className="rounded-2xl bg-canvas p-4">
            <p className="flex items-center gap-1.5 font-semibold text-ink">
              <BadgeCheck className="size-4 text-verified" /> Photo verification
            </p>
            {me.profile?.isPhotoVerified ? (
              <p className="mt-1 text-sm text-success">You&apos;re photo verified.</p>
            ) : verification?.status === "PENDING" && verification.selfieSubmitted ? (
              <div role="status" className="mt-2 space-y-1 rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-ink">
                <p className="font-semibold">Verification sent ✔</p>
                <p className="text-ink-muted">Your selfie is with our team. An admin will review it soon and you&apos;ll get a notification as soon as it&apos;s done. Nothing else to do for now.</p>
              </div>
            ) : verification?.status === "PENDING" ? (
              <div className="mt-2 space-y-2 text-sm text-ink">
                <p>
                  Pose: <strong>{verification.poseHint}</strong>. Take a clear selfie doing this pose. A moderator compares it with your profile photos.
                </p>
                <input
                  ref={selfieRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="user"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setUploadingSelfie(true);
                      const token = await uploadFile(client, file, "VERIFICATION");
                      const res = await submitPhoto({ uploadToken: token });
                      if (res.error) throw new Error(errorMessage(res.error));
                      toast.success("Verification sent. An admin will review your selfie soon.", { duration: 6000 });
                      reload();
                    } catch (err) {
                      toast.error((err as Error).message);
                    } finally {
                      setUploadingSelfie(false);
                    }
                  }}
                />
                <Button size="sm" variant="accent" onClick={() => selfieRef.current?.click()} disabled={uploadingSelfie || photoState.fetching}>
                  {uploadingSelfie ? <Loader2 className="animate-spin" /> : <Camera />} Upload selfie
                </Button>
                <p className="text-xs text-ink-muted">After you upload, a moderator reviews it and you&apos;ll be notified.</p>
              </div>
            ) : (
              <div className="mt-2 text-sm text-ink">
                {verification?.status === "REJECTED" ? <p className="mb-2 text-danger">Last attempt wasn&apos;t approved{verification.reviewNote ? `: ${verification.reviewNote}` : "."}</p> : null}
                <Button
                  size="sm"
                  variant="soft"
                  onClick={async () => {
                    const res = await requestPhoto({});
                    if (res.error) toast.error(errorMessage(res.error));
                    else reload();
                  }}
                >
                  Start photo verification
                </Button>
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      <Card id="privacy">
        <CardHeader title="Privacy" description="Your exact location, email, phone and birthday are never shown." />
        <CardBody className="divide-y divide-ink/8 py-2">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">Profile visibility</p>
              <p className="text-sm text-ink-muted">Hidden profiles don&apos;t appear in discovery.</p>
            </div>
            <NativeSelect aria-label="Profile visibility" value={privacy.profileVisibility} onChange={(e) => setPrivacy({ profileVisibility: e.target.value as typeof privacy.profileVisibility })} className="h-10 w-52">
              <option value="EVERYONE">Everyone</option>
              <option value="CONNECTIONS">Connections only</option>
              <option value="HIDDEN">Hidden</option>
            </NativeSelect>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <p className="text-sm font-semibold text-ink">Vibe Check answers visible to</p>
            <NativeSelect aria-label="Vibe answers visibility" value={privacy.vibeAnswersVisibility} onChange={(e) => setPrivacy({ vibeAnswersVisibility: e.target.value as typeof privacy.vibeAnswersVisibility })} className="h-10 w-52">
              <option value="EVERYONE">Everyone</option>
              <option value="CONNECTIONS">Connections</option>
              <option value="NOBODY">Only me</option>
            </NativeSelect>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <p className="text-sm font-semibold text-ink">Gifts from</p>
            <NativeSelect aria-label="Allow gifts from" value={privacy.allowGiftsFrom} onChange={(e) => setPrivacy({ allowGiftsFrom: e.target.value as typeof privacy.allowGiftsFrom })} className="h-10 w-52">
              <option value="CONNECTIONS">My connections</option>
              <option value="NOBODY">Nobody (gifts off)</option>
            </NativeSelect>
          </div>
          <Switch checked={privacy.showAge} onCheckedChange={(v) => setPrivacy({ showAge: v })} label="Show my age" />
          <Switch checked={privacy.showCity} onCheckedChange={(v) => setPrivacy({ showCity: v })} label="Show my city" />
          <Switch checked={privacy.showOnlineStatus} onCheckedChange={(v) => setPrivacy({ showOnlineStatus: v })} label="Show when I'm active" />
          <Switch checked={privacy.readReceipts} onCheckedChange={(v) => setPrivacy({ readReceipts: v })} label="Read receipts" description="If off, others won't see when you've read their messages." />
          <Switch checked={privacy.allowCompliments} onCheckedChange={(v) => setPrivacy({ allowCompliments: v })} label="Receive anonymous compliments" />
          <Switch checked={privacy.streaksEnabled} onCheckedChange={(v) => setPrivacy({ streaksEnabled: v })} label="Streaks" description="Optional and guilt-free. Missing a day never affects your matches." />
          <Switch checked={privacy.analyticsConsent} onCheckedChange={(v) => setPrivacy({ analyticsConsent: v })} label="Help improve SoftLifeMatch" description="Share anonymous usage analytics. Off by default." />
        </CardBody>
      </Card>

      <Card id="preferences">
        <CardHeader title="Discovery preferences" description="Separate settings for each mode. People who fit are shown first; everyone can still be browsed and searched." />
        <CardBody className="space-y-4">
          {me.preferences.map((p) => (
            <PreferencesEditor key={p.mode} pref={p} onSaved={reload} />
          ))}
        </CardBody>
      </Card>

      <Card id="safety">
        <CardHeader title="Safety check-ins" description="Meeting someone? Schedule a check-in. If you don't confirm you're safe within 30 minutes, we'll nudge you and email your trusted contact (when email delivery is configured)." />
        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="What's the plan?">{(p) => <Input {...p} maxLength={120} value={checkin.label} onChange={(e) => setCheckin({ ...checkin, label: e.target.value })} placeholder="Coffee with Amara in Lekki" />}</Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Date">{(p) => <Input {...p} type="date" value={checkin.date} onChange={(e) => setCheckin({ ...checkin, date: e.target.value })} />}</Field>
              <Field label="Check in at">{(p) => <Input {...p} type="time" value={checkin.time} onChange={(e) => setCheckin({ ...checkin, time: e.target.value })} />}</Field>
            </div>
            <Field label="Trusted contact name (optional)">{(p) => <Input {...p} maxLength={80} value={checkin.contactName} onChange={(e) => setCheckin({ ...checkin, contactName: e.target.value })} />}</Field>
            <Field label="Trusted contact email (optional)">{(p) => <Input {...p} type="email" value={checkin.contactEmail} onChange={(e) => setCheckin({ ...checkin, contactEmail: e.target.value })} />}</Field>
          </div>
          <Button
            variant="accent"
            disabled={!checkin.label || !checkin.date || checkinState.fetching}
            onClick={async () => {
              const res = await schedule({
                input: {
                  label: checkin.label,
                  checkInAt: new Date(`${checkin.date}T${checkin.time}`).toISOString(),
                  trustedContactName: checkin.contactName || null,
                  trustedContactEmail: checkin.contactEmail || null,
                },
              });
              if (res.error) toast.error(errorMessage(res.error));
              else {
                toast.success("Check-in scheduled");
                setCheckin({ label: "", date: "", time: "20:00", contactName: "", contactEmail: "" });
                reload();
              }
            }}
          >
            <ShieldCheck /> Schedule check-in
          </Button>
          {data.safetyCheckins.length ? (
            <ul className="space-y-2">
              {data.safetyCheckins.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas p-3 text-sm">
                  <Clock className="size-4 text-ink-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold text-ink">{c.label}</span> · {formatDateTime(c.checkInAt)}
                    {c.trustedContactName ? ` · contact: ${c.trustedContactName}` : ""}
                  </span>
                  <Badge tone={c.status === "SAFE" ? "mint" : c.status === "MISSED" ? "danger" : c.status === "CANCELLED" ? "neutral" : "warning"}>{c.status}</Badge>
                  {c.status === "SCHEDULED" || c.status === "MISSED" ? (
                    <Button size="sm" variant="accent" onClick={async () => { await confirmCheckin({ id: c.id }); reload(); }}>
                      I&apos;m safe
                    </Button>
                  ) : null}
                  {c.status === "SCHEDULED" ? (
                    <Button size="sm" variant="ghost" onClick={async () => { await cancelCheckin({ id: c.id }); reload(); }}>
                      Cancel
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          <details className="rounded-2xl border border-ink/8 p-4 text-sm">
            <summary className="cursor-pointer font-semibold text-ink">Safety tips</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-muted">
              {data.safetyTips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </details>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Blocked people" />
        <CardBody>
          {data.blockedUsers.length ? (
            <ul className="space-y-2">
              {data.blockedUsers.map((b) => (
                <li key={b.userId} className="flex items-center gap-3">
                  <Avatar seed={b.avatarSeed} name={b.displayName} size={36} />
                  <span className="flex-1 text-sm font-semibold text-ink">{b.displayName}</span>
                  <Button size="sm" variant="outline" onClick={async () => { await unblock({ userId: b.userId }); reload(); }}>
                    Unblock
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">You haven&apos;t blocked anyone.</p>
          )}
        </CardBody>
      </Card>

      {data.myReports.length ? (
        <Card>
          <CardHeader title="Your reports" description="Status of reports you've made." />
          <CardBody>
            <ul className="space-y-2 text-sm">
              {data.myReports.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2">
                  <span className="text-ink">
                    {r.targetKind.toLowerCase()} · {r.reason.toLowerCase().replace(/_/g, " ")} · {new Date(r.createdAt).toLocaleDateString()}
                  </span>
                  <Badge tone={r.status === "ACTIONED" ? "mint" : r.status === "DISMISSED" ? "neutral" : "warning"}>{r.status.replace("_", " ")}</Badge>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : null}

      <Card id="account">
        <CardHeader title="Account" description="Log out, or delete your account for good." />
        <CardBody className="space-y-4">
          <LogoutButton />
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 /> Delete my account
          </Button>
        </CardBody>
      </Card>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete your account?"
        description="Your profile, photos, messages and matches are permanently deleted straight away. This cannot be undone. Type DELETE to confirm."
        confirmLabel="Delete account"
        busy={delState.fetching}
        onConfirm={async () => {
          const res = await deleteAccount({ confirmation: confirmText });
          if (res.error) toast.error(errorMessage(res.error));
          // A full page load, so nothing from the deleted account stays in memory.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          else window.location.assign("/");
        }}
      >
        <Input aria-label="Type DELETE to confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
      </ConfirmDialog>
    </div>
  );
}
