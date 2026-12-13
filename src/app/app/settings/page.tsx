"use client";

import {
  BadgeCheck,
  Ban,
  Bell,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Heart,
  Info,
  Loader2,
  Lock,
  Mail,
  Moon,
  Phone,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  UserRound,
  Users,
  X,
  CalendarDays,
  LifeBuoy,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useClient, useMutation, useQuery } from "urql";
import { LogoutButton } from "@/components/app/logout-button";
import { usePush } from "@/components/app/push-settings";
import { useShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, ConfirmDialog, Dialog, DialogContent, ErrorNotice, Input, Skeleton, Switch } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { RequestEmailVerificationMutation, RequestPhoneVerificationMutation, VerifyPhoneMutation } from "@/graphql/documents/account";
import { SendTestPushMutation } from "@/graphql/documents/push";
import {
  CancelCheckinMutation,
  ConfirmCheckinMutation,
  DeleteAccountMutation,
  MyDataExportQuery,
  RequestPhotoVerificationMutation,
  ScheduleCheckinMutation,
  SetEmailNotificationsMutation,
  SettingsQuery,
  SubmitPhotoVerificationMutation,
  UnblockUserMutation,
  UpdatePreferencesMutation,
  UpdatePrivacyMutation,
} from "@/graphql/documents/trust";
import type { ConnectionMode, Gender, Intention, PrivacySettingsInput, SettingsQuery as SettingsData } from "@/graphql/generated/graphql";
import { LocationShare } from "@/components/app/location-share";
import { TwoFactorPanel } from "@/components/app/two-factor";
import { ThemePicker } from "@/components/app/theme-toggle";
import { GENDERS, INTENTION_INFO, INTENTIONS } from "@/lib/constants";
import { uploadFile } from "@/lib/upload";
import { cn, formatDateTime } from "@/lib/utils";

type Me = NonNullable<SettingsData["me"]>;
type Pref = Me["preferences"][number];

const SECTIONS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "appearance", label: "Appearance", icon: Moon },
  { id: "security", label: "Two-factor sign-in", icon: Smartphone },
  { id: "verification", label: "Verification", icon: ShieldCheck },
  { id: "privacy", label: "Privacy", icon: Lock },
  { id: "preferences", label: "Discovery preferences", icon: SlidersHorizontal },
  { id: "safety", label: "Safety check-ins", icon: LifeBuoy },
  { id: "blocked", label: "Blocked people", icon: Ban },
  { id: "account", label: "Account", icon: UserRound },
];

const SHOW_ME: Record<Gender, string> = { WOMAN: "Female", MAN: "Male", NON_BINARY: "Non-binary", OTHER: "Self-described" };
const DISTANCES = [5, 10, 25, 50, 100, 250, 500];
// Every allowed age (18 to 100), so a saved range always shows as it really is.
const AGES = Array.from({ length: 83 }, (_, i) => 18 + i);

function Section({ id, icon: SectionIcon, title, description, aside, children, className }: { id: string; icon: LucideIcon; title: string; description: string; aside?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("scroll-mt-24 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft sm:p-5", className)}>
      <div className="flex flex-wrap items-start gap-3">
        <SectionIcon aria-hidden className="mt-0.5 size-6 shrink-0 text-accent-ink" />
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="font-display text-lg font-bold text-ink sm:text-xl">
            {title}
          </h2>
          <p className="text-sm text-ink-muted">{description}</p>
        </div>
        {aside ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{aside}</div> : null}
      </div>
      {children ? <div className="mt-4">{children}</div> : null}
    </section>
  );
}

function ToggleRow({ icon: RowIcon, title, description, checked, onChange, disabled, label, extra }: { icon?: LucideIcon; title: string; description?: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string; extra?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-3">
      {RowIcon ? <RowIcon aria-hidden className="size-6 shrink-0 text-ink-muted" /> : null}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">{title}</p>
        {description ? <p className="text-xs text-ink-muted">{description}</p> : null}
        {extra}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={label ?? title} />
    </div>
  );
}

function Picker({ label, value, onChange, children, info, className }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; info?: string; className?: string }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-sm font-semibold text-ink">
        {label}
        {info ? (
          <span title={info} aria-label={info} className="text-ink-muted">
            <Info className="size-3.5" />
          </span>
        ) : null}
      </span>
      <span className="relative block">
        <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="h-10 w-full appearance-none rounded-xl border border-ink/15 bg-surface pl-3 pr-9 text-sm text-ink outline-none focus:border-accent-strong">
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
      </span>
    </label>
  );
}

function NotificationsSection({ me, onChanged }: { me: Me; onChanged: () => void }) {
  const { state, busy, change } = usePush();
  const [, setEmail] = useMutation(SetEmailNotificationsMutation);
  const [testState, sendTest] = useMutation(SendTestPushMutation);
  const pushHelp: Record<string, string> = {
    blocked: "Notifications are blocked for this site. Allow them in your browser or phone settings, then reload.",
    "ios-install": "On iPhone or iPad: open this site in Safari, tap Share, choose “Add to Home Screen”, then turn notifications on from there.",
    unsupported: "This browser can't show notifications. Try Chrome, Edge, Firefox or Safari.",
  };
  return (
    <Section id="notifications" icon={Bell} title="Notification preferences" description="Choose what you want to be notified about and how.">
      <div className="divide-y divide-ink/8 rounded-2xl border border-ink/8 bg-surface/60 px-3">
        <div>
          <h3 className="sr-only">Phone notifications</h3>
          <ToggleRow
            icon={Smartphone}
            title="Push notifications"
            label="Push notifications on this device"
            description="Get alerts on this device (matches, messages, activities, etc.)."
            checked={state === "on"}
            disabled={busy || !state || state === "blocked" || state === "unsupported" || state === "ios-install"}
            onChange={(on) => void change(on)}
            extra={
              state && pushHelp[state] ? (
                <p className="mt-1 text-xs text-notice-ink">{pushHelp[state]}</p>
              ) : state === "on" ? (
                <button
                  type="button"
                  disabled={testState.fetching}
                  onClick={async () => {
                    const res = await sendTest({});
                    if (res.error) toast.error(errorMessage(res.error));
                    else toast.success("Test sent. It should arrive in a few seconds.");
                  }}
                  className="mt-1 text-xs font-semibold text-accent-ink hover:underline"
                >
                  Send a test notification
                </button>
              ) : null
            }
          />
        </div>
        <ToggleRow
          icon={Mail}
          title="Email notifications"
          description="Receive important updates and activity summaries by email (never more than 15 a day)."
          checked={me.emailNotifications}
          onChange={async (on) => {
            const res = await setEmail({ enabled: on });
            if (res.error) toast.error(errorMessage(res.error));
            else {
              toast.success(on ? "Email notifications are on" : "Email notifications are off");
              onChanged();
            }
          }}
        />
      </div>
    </Section>
  );
}

function VerificationSection({ me, verification, onChanged }: { me: Me; verification: SettingsData["myVerification"][number] | undefined; onChanged: () => void }) {
  const client = useClient();
  const { config } = useShell();
  const [open, setOpen] = useState(false);
  const [emailState, requestEmail] = useMutation(RequestEmailVerificationMutation);
  const [phoneReqState, requestPhone] = useMutation(RequestPhoneVerificationMutation);
  const [phoneVerState, verifyPhone] = useMutation(VerifyPhoneMutation);
  const [, requestPhoto] = useMutation(RequestPhotoVerificationMutation);
  const [photoState, submitPhoto] = useMutation(SubmitPhotoVerificationMutation);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [phoneSent, setPhoneSent] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const selfie = useRef<HTMLInputElement>(null);
  const verified = Boolean(me.profile?.isPhotoVerified);
  const pending = verification?.status === "PENDING" && verification.selfieSubmitted;

  return (
    <Section
      id="verification"
      icon={ShieldCheck}
      title="Verification"
      description="Verify your identity to build trust and get better connections."
      aside={
        <>
          {verified ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1.5 text-sm font-semibold text-success">
              <CheckCircle2 className="size-4" /> Verified
            </span>
          ) : pending ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-notice px-3 py-1.5 text-sm font-semibold text-notice-ink">
              <Clock className="size-4" /> In review
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-3 py-1.5 text-sm font-semibold text-ink-muted">Not verified</span>
          )}
          <Button variant="outline" size="sm" className="rounded-full" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            Manage verification
          </Button>
        </>
      }
    >
      {open ? (
        <div className="space-y-4 rounded-2xl border border-ink/8 bg-surface/60 p-4">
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
                  if (res.error) toast.error(errorMessage(res.error));
                  else if (res.data?.requestEmailVerification) toast(res.data.requestEmailVerification.message);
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
                          onChanged();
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
            {verified ? (
              <p className="mt-1 text-sm text-success">You&apos;re photo verified.</p>
            ) : pending ? (
              <div role="status" className="mt-2 space-y-1 rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-ink">
                <p className="font-semibold">Verification sent ✔</p>
                <p className="text-ink-muted">Your selfie is with our team. You&apos;ll get a notification as soon as it&apos;s reviewed.</p>
              </div>
            ) : verification?.status === "PENDING" ? (
              <div className="mt-2 space-y-2 text-sm text-ink">
                <p>
                  Pose: <strong>{verification.poseHint}</strong>. Take a clear selfie doing this pose. A moderator compares it with your profile photos.
                </p>
                <input
                  ref={selfie}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="user"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setUploading(true);
                      const token = await uploadFile(client, file, "VERIFICATION");
                      const res = await submitPhoto({ uploadToken: token });
                      if (res.error) throw new Error(errorMessage(res.error));
                      toast.success("Verification sent. An admin will review your selfie soon.", { duration: 6000 });
                      onChanged();
                    } catch (err) {
                      toast.error((err as Error).message);
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
                <Button size="sm" variant="accent" onClick={() => selfie.current?.click()} disabled={uploading || photoState.fetching}>
                  {uploading ? <Loader2 className="animate-spin" /> : <Camera />} Upload selfie
                </Button>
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
                    else onChanged();
                  }}
                >
                  Start photo verification
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Section>
  );
}

function PrivacySection({ privacy, onChanged }: { privacy: Me["privacy"]; onChanged: () => void }) {
  const [, update] = useMutation(UpdatePrivacyMutation);
  const set = async (input: PrivacySettingsInput) => {
    const res = await update({ input });
    if (res.error) toast.error(errorMessage(res.error));
    else onChanged();
  };
  return (
    <Section id="privacy" icon={Lock} title="Privacy" description="Control who can see your information and how you appear on the app.">
      <div className="grid grid-cols-1 gap-x-6 gap-y-3 rounded-2xl border border-ink/8 bg-surface/60 p-4 md:grid-cols-2">
        <Picker label="Profile visibility" info="Hidden profiles don't appear in discovery. Your exact location, email, phone and birthday are never shown." value={privacy.profileVisibility} onChange={(v) => set({ profileVisibility: v as typeof privacy.profileVisibility })}>
          <option value="EVERYONE">Everyone</option>
          <option value="CONNECTIONS">Connections only</option>
          <option value="HIDDEN">Hidden</option>
        </Picker>
        <Picker label="Who can see my Vibe Check answers" value={privacy.vibeAnswersVisibility} onChange={(v) => set({ vibeAnswersVisibility: v as typeof privacy.vibeAnswersVisibility })}>
          <option value="EVERYONE">Everyone</option>
          <option value="CONNECTIONS">My connections</option>
          <option value="NOBODY">Only me</option>
        </Picker>
        <ToggleRow title="Show my age" checked={privacy.showAge} onChange={(v) => set({ showAge: v })} />
        <ToggleRow title="Show my birthday" description="Shows the day and month, like 14 March. Never the year." checked={privacy.showBirthday} onChange={(v) => set({ showBirthday: v })} />
        <ToggleRow title="Show when I'm active" checked={privacy.showOnlineStatus} onChange={(v) => set({ showOnlineStatus: v })} />
        <ToggleRow title="Show my city" checked={privacy.showCity} onChange={(v) => set({ showCity: v })} />
        <ToggleRow title="Read receipts" description="If off, others won't see when you've read their messages." checked={privacy.readReceipts} onChange={(v) => set({ readReceipts: v })} />
        <Picker label="Who can send me gifts" value={privacy.allowGiftsFrom} onChange={(v) => set({ allowGiftsFrom: v as typeof privacy.allowGiftsFrom })}>
          <option value="CONNECTIONS">My connections</option>
          <option value="NOBODY">Nobody (gifts off)</option>
        </Picker>
        <ToggleRow title="Receive anonymous compliments" checked={privacy.allowCompliments} onChange={(v) => set({ allowCompliments: v })} />
        <ToggleRow title="Streaks" description="Optional and guilt-free. Missing a day never affects your matches." checked={privacy.streaksEnabled} onChange={(v) => set({ streaksEnabled: v })} />
        <ToggleRow title="Help improve SoftLifeMatch" description="Share anonymous usage analytics. Off by default." checked={privacy.analyticsConsent} onChange={(v) => set({ analyticsConsent: v })} />
      </div>
    </Section>
  );
}

function PreferenceCard({ pref, onSaved }: { pref: Pref; onSaved: () => void }) {
  const [state, save] = useMutation(UpdatePreferencesMutation);
  const [v, setV] = useState(pref);
  const dating = pref.mode === "DATING";
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const dirty = JSON.stringify(v) !== JSON.stringify(pref);
  return (
    <div data-mode={pref.mode} className={cn("space-y-3 rounded-2xl border p-4", dating ? "border-coral/30 bg-coral/8" : "border-mint-deep/20 bg-mint/40")}>
      <div className="flex items-center justify-between gap-3">
        <p className={cn("flex items-center gap-2 font-display font-bold", dating ? "text-accent-ink" : "text-mint-deep")}>
          {dating ? <Heart className="size-5" /> : <Users className="size-5" />} {dating ? "Dating" : "Friendship & activities"}
        </p>
        <Switch checked={v.discoverable} onCheckedChange={(d) => setV({ ...v, discoverable: d })} aria-label={`Discoverable in ${pref.mode.toLowerCase()} mode`} className={dating ? undefined : "data-[state=checked]:bg-mint-deep"} />
      </div>
      {!v.discoverable ? <p className="text-xs text-ink-muted">Hidden from discovery in this mode. Existing connections stay.</p> : null}
      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink">Show me people between</p>
        <div className="flex items-center gap-2">
          <Picker label="Minimum age" value={String(v.minAge)} onChange={(x) => setV({ ...v, minAge: Number(x) })} className="w-24 [&>span:first-child]:sr-only">
            {AGES.map((a) => <option key={a} value={a}>{a}</option>)}
          </Picker>
          <span className="text-ink-muted">–</span>
          <Picker label="Maximum age" value={String(v.maxAge)} onChange={(x) => setV({ ...v, maxAge: Number(x) })} className="w-24 [&>span:first-child]:sr-only">
            {AGES.map((a) => <option key={a} value={a}>{a}</option>)}
          </Picker>
          <span className="text-sm text-ink-muted">years</span>
        </div>
      </div>
      <Picker label="Within" value={v.maxDistanceKm ? String(v.maxDistanceKm) : ""} onChange={(x) => setV({ ...v, maxDistanceKm: x ? Number(x) : null })}>
        {DISTANCES.map((d) => <option key={d} value={d}>{d} km</option>)}
        {v.maxDistanceKm && !DISTANCES.includes(v.maxDistanceKm) ? <option value={v.maxDistanceKm}>{v.maxDistanceKm} km</option> : null}
        <option value="">Anywhere</option>
      </Picker>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink">Show me</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={v.genders.length === GENDERS.length}
            onClick={() => setV({ ...v, genders: v.genders.length === GENDERS.length ? [] : [...GENDERS] })}
            className={cn("rounded-full border px-3.5 py-1.5 text-xs font-semibold transition", v.genders.length === GENDERS.length ? (dating ? "border-accent-strong bg-accent-strong text-white" : "border-mint-deep bg-mint-deep text-white") : "border-ink/15 bg-surface text-ink hover:border-ink/30")}
          >
            All
          </button>
          {GENDERS.map((g) => {
            const on = v.genders.includes(g);
            return (
              <button key={g} type="button" aria-pressed={on} onClick={() => setV({ ...v, genders: toggle<Gender>(v.genders, g) })} className={cn("rounded-full border px-3.5 py-1.5 text-xs font-semibold transition", on ? (dating ? "border-accent-strong bg-accent-strong text-white" : "border-mint-deep bg-mint-deep text-white") : "border-ink/15 bg-surface text-ink hover:border-ink/30")}>
                {SHOW_ME[g]}
              </button>
            );
          })}
        </div>
        <p className="mt-1 text-xs text-ink-muted">{v.genders.length ? "The people you choose are shown first." : "Everyone."}</p>
      </div>
      {dating ? (
        <div>
          <p className="mb-1.5 text-sm font-semibold text-ink">Show these first</p>
          <div className="flex flex-wrap gap-2">
            {INTENTIONS.filter((i) => INTENTION_INFO[i].family !== "platonic").map((i) => {
              const on = v.acceptableIntentions.includes(i);
              return (
                <button key={i} type="button" aria-pressed={on} onClick={() => setV({ ...v, acceptableIntentions: toggle<Intention>(v.acceptableIntentions, i) })} className={cn("rounded-full border px-3 py-1 text-xs font-semibold transition", on ? "border-accent-strong bg-accent-soft text-accent-ink" : "border-ink/15 bg-surface text-ink")}>
                  {INTENTION_INFO[i].short}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      <ToggleRow title="Same country only" checked={v.sameCountryOnly} onChange={(c) => setV({ ...v, sameCountryOnly: c })} />
      <Button
        variant={dating ? "accent" : "primary"}
        size="sm"
        className="rounded-full"
        disabled={state.fetching || !dirty}
        onClick={async () => {
          const res = await save({ input: { mode: v.mode as ConnectionMode, discoverable: v.discoverable, minAge: v.minAge, maxAge: v.maxAge, genders: v.genders, maxDistanceKm: v.maxDistanceKm, sameCountryOnly: v.sameCountryOnly, acceptableIntentions: v.acceptableIntentions } });
          if (res.error) toast.error(errorMessage(res.error));
          else {
            toast.success("Preferences saved");
            onSaved();
          }
        }}
      >
        {state.fetching ? <Loader2 className="animate-spin" /> : null} {dirty ? "Save" : "Saved"}
      </Button>
    </div>
  );
}

function SafetySection({ checkins, onChanged }: { checkins: SettingsData["safetyCheckins"]; onChanged: () => void }) {
  const [state, schedule] = useMutation(ScheduleCheckinMutation);
  const [, confirm] = useMutation(ConfirmCheckinMutation);
  const [, cancel] = useMutation(CancelCheckinMutation);
  const [form, setForm] = useState({ label: "", date: "", time: "20:00" });
  const [contact, setContact] = useState<{ name: string; email: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", email: "" });
  return (
    <Section id="safety" icon={LifeBuoy} title="Safety check-ins" description="Add a trusted contact and set a check-in time for extra safety on dates or meetups. If you don't confirm you're safe within 30 minutes, we nudge you and email your contact.">
      <div className="space-y-3 rounded-2xl border border-ink/8 bg-surface/60 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-ink">What&apos;s the plan?</span>
            <Input maxLength={120} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Date / meetup with Amara in Lekki" aria-label="What's the plan?" />
          </label>
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1 text-sm font-semibold text-ink"><CalendarDays className="size-3.5" /> Date</span>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} aria-label="Date" />
          </label>
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1 text-sm font-semibold text-ink"><Clock className="size-3.5" /> Check-in at</span>
            <Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} aria-label="Check in at" />
          </label>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-ink">Trusted contact</p>
            <div className="flex flex-wrap items-center gap-2">
              {contact ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-surface px-3 py-1 text-xs font-semibold text-ink">
                  <UserRound className="size-3.5" /> {contact.name}
                  <button type="button" aria-label={`Remove ${contact.name}`} onClick={() => setContact(null)} className="text-ink-muted hover:text-ink">
                    <X className="size-3.5" />
                  </button>
                </span>
              ) : (
                <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-surface px-3 py-1 text-xs font-semibold text-ink hover:border-accent-strong/50">
                  <Plus className="size-3.5" /> Add contact
                </button>
              )}
            </div>
          </div>
          <Button
            variant="accent"
            className="rounded-full"
            disabled={!form.label || !form.date || state.fetching}
            onClick={async () => {
              const res = await schedule({ input: { label: form.label, checkInAt: new Date(`${form.date}T${form.time}`).toISOString(), trustedContactName: contact?.name || null, trustedContactEmail: contact?.email || null } });
              if (res.error) toast.error(errorMessage(res.error));
              else {
                toast.success("Check-in scheduled");
                setForm({ label: "", date: "", time: "20:00" });
                onChanged();
              }
            }}
          >
            <CalendarDays /> Schedule check-in
          </Button>
        </div>
      </div>
      {checkins.length ? (
        <ul className="mt-3 space-y-2">
          {checkins.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas p-3 text-sm">
              <Clock className="size-4 text-ink-muted" />
              <span className="min-w-0 flex-1">
                <span className="font-semibold text-ink">{c.label}</span> · {formatDateTime(c.checkInAt)}
                {c.trustedContactName ? ` · contact: ${c.trustedContactName}` : ""}
              </span>
              <Badge tone={c.status === "SAFE" ? "mint" : c.status === "MISSED" ? "danger" : c.status === "CANCELLED" ? "neutral" : "warning"}>{c.status}</Badge>
              {c.status === "SCHEDULED" || c.status === "MISSED" ? (
                <Button size="sm" variant="accent" onClick={async () => { await confirm({ id: c.id }); onChanged(); }}>
                  I&apos;m safe
                </Button>
              ) : null}
              {c.status === "SCHEDULED" ? (
                <Button size="sm" variant="ghost" onClick={async () => { await cancel({ id: c.id }); onChanged(); }}>
                  Cancel
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent title="Add a trusted contact" description="Someone you trust, like a sibling or a close friend. They're only emailed if you miss your check-in.">
          <div className="space-y-3">
            <Input aria-label="Contact name" placeholder="Name, e.g. Tolu (Sister)" maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <Input aria-label="Contact email" type="email" placeholder="Their email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            <Button
              variant="accent"
              className="w-full"
              disabled={!draft.name.trim()}
              onClick={() => {
                setContact({ name: draft.name.trim(), email: draft.email.trim() });
                setDraft({ name: "", email: "" });
                setAdding(false);
              }}
            >
              <Plus /> Add contact
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

export default function SettingsPage() {
  const client = useClient();
  const [{ data, fetching, error }, refetch] = useQuery({ query: SettingsQuery });
  const [, unblock] = useMutation(UnblockUserMutation);
  const [delState, deleteAccount] = useMutation(DeleteAccountMutation);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [tipsOpen, setTipsOpen] = useState(false);
  const [blockedOpen, setBlockedOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [active, setActive] = useState("notifications");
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

  const go = (id: string) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  async function download() {
    setExporting(true);
    const res = await client.query(MyDataExportQuery, {}, { requestPolicy: "network-only" }).toPromise();
    setExporting(false);
    if (res.error || !res.data) return toast.error(errorMessage(res.error, "Couldn't prepare your data. Please try again."));
    // "octet-stream" makes every browser save the file instead of opening it as a page (phones included).
    const blob = new Blob([res.data.myDataExport], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `softlifematch-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    toast.success("Saved to your downloads as a .json file. Open it with any text editor.");
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="page-eyebrow">Settings & safety</p>
          <h1 className="page-title mt-1">Settings &amp; safety</h1>
          <p className="mt-1 text-sm text-ink-muted sm:text-base">Control your account, privacy, discovery and safety on SoftLifeMatch.</p>
        </div>
        <Button variant="outline" size="sm" className="rounded-full bg-surface/70" onClick={() => setTipsOpen(true)}>
          <ShieldCheck /> Safety tips
        </Button>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[15.5rem_1fr] lg:items-start">
        <nav aria-label="Settings sections" className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-2 shadow-soft lg:sticky lg:top-20">
          <ul className="divide-y divide-ink/6">
            {SECTIONS.map((s) => {
              const on = active === s.id;
              const NavIcon = s.icon;
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => go(s.id)} aria-current={on ? "true" : undefined} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition", on ? "bg-accent-strong text-white max-lg:bg-accent-soft max-lg:text-accent-ink" : "text-ink hover:bg-ink/5")}>
                    <NavIcon aria-hidden className="size-5 shrink-0" />
                    <span className="flex-1">{s.label}</span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 opacity-70" />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0 space-y-4">
          <NotificationsSection me={me} onChanged={reload} />
          <Section id="appearance" icon={Moon} title="Appearance" description="Choose a light or dark look. This is remembered on this device.">
            <ThemePicker />
          </Section>
          <Section id="security" icon={Smartphone} title="Two-factor sign-in" description="Protect your account from being taken over, even if your password leaks.">
            <TwoFactorPanel />
          </Section>
          <VerificationSection me={me} verification={data.myVerification[0]} onChanged={reload} />
          <PrivacySection privacy={me.privacy} onChanged={reload} />
          <Section id="preferences" icon={SlidersHorizontal} title="Discovery preferences" description="Set who you'd like to meet and the kind of connections you're open to. People who fit are shown first; everyone can still be browsed and searched.">
            <div className="mb-3 rounded-2xl bg-canvas px-4">
              <LocationShare />
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {me.preferences.map((p) => (
                <PreferenceCard key={p.mode} pref={p} onSaved={reload} />
              ))}
            </div>
          </Section>
          <SafetySection checkins={data.safetyCheckins} onChanged={reload} />
          <Section
            id="blocked"
            icon={Ban}
            title="Blocked people"
            description="People you've blocked won't be able to find, view or interact with you."
            aside={
              <>
                <span className="rounded-full bg-ink/5 px-3 py-1.5 text-sm font-semibold text-ink">{data.blockedUsers.length} blocked</span>
                <Button variant="outline" size="sm" className="rounded-full" aria-expanded={blockedOpen} onClick={() => setBlockedOpen((o) => !o)}>
                  Manage blocked list
                </Button>
              </>
            }
          >
            {blockedOpen ? (
              <div className="space-y-4">
                {data.blockedUsers.length ? (
                  <ul className="space-y-2">
                    {data.blockedUsers.map((b) => (
                      <li key={b.userId} className="flex items-center gap-3 rounded-2xl bg-canvas p-3">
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
                {data.myReports.length ? (
                  <div>
                    <p className="mb-2 text-sm font-semibold text-ink">Reports you&apos;ve made</p>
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
                  </div>
                ) : null}
              </div>
            ) : null}
          </Section>
          <Section
            id="account"
            icon={UserRound}
            title="Account"
            description="Manage your account, download your data or delete your account."
            aside={
              <>
                <Button variant="outline" size="sm" className="rounded-full" onClick={download} disabled={exporting}>
                  {exporting ? <Loader2 className="animate-spin" /> : <Download />} Download my data
                </Button>
                <Button variant="outline" size="sm" className="rounded-full border-danger/40 text-danger hover:bg-danger/5" onClick={() => setDeleteOpen(true)}>
                  <Trash2 /> Delete my account
                </Button>
              </>
            }
          >
            <div className="lg:hidden">
              <LogoutButton />
            </div>
          </Section>
        </div>
      </div>

      <Dialog open={tipsOpen} onOpenChange={setTipsOpen}>
        <DialogContent title="Safety tips" description="Simple habits that keep meeting new people fun and safe.">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink">
            {data.safetyTips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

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
