"use client";

import { Check, Copy, Download, Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ConfirmTwoFactorSetupMutation, DisableTwoFactorMutation, RegenerateRecoveryCodesMutation, StartTwoFactorSetupMutation, TwoFactorStatusQuery } from "@/graphql/documents/account";

type Setup = { secret: string; qrSvg: string };

/** Turn two-factor sign-in on or off, and look after recovery codes. */
export function TwoFactorPanel() {
  const [{ data, fetching }, refetch] = useQuery({ query: TwoFactorStatusQuery, requestPolicy: "cache-and-network" });
  const [startState, start] = useMutation(StartTwoFactorSetupMutation);
  const [confirmState, confirm] = useMutation(ConfirmTwoFactorSetupMutation);
  const [offState, off] = useMutation(DisableTwoFactorMutation);
  const [newState, regenerate] = useMutation(RegenerateRecoveryCodesMutation);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [mode, setMode] = useState<"off" | "codes" | null>(null);

  if (fetching && !data) return <Skeleton className="h-24" />;
  const enabled = data?.twoFactorStatus.enabled ?? false;

  async function begin() {
    const res = await start({});
    if (res.error) toast.error(errorMessage(res.error));
    else if (res.data) {
      setSetup(res.data.startTwoFactorSetup);
      setCode("");
    }
  }
  async function finishSetup() {
    const res = await confirm({ code });
    if (res.error) return toast.error(errorMessage(res.error));
    setSetup(null);
    setCode("");
    setRecovery(res.data?.confirmTwoFactorSetup ?? null);
    toast.success("Two-factor sign-in is on.");
    refetch({ requestPolicy: "network-only" });
  }
  async function turnOff() {
    const res = await off({ code });
    if (res.error) return toast.error(errorMessage(res.error));
    setMode(null);
    setCode("");
    toast.success("Two-factor sign-in is off.");
    refetch({ requestPolicy: "network-only" });
  }
  async function newCodes() {
    const res = await regenerate({ code });
    if (res.error) return toast.error(errorMessage(res.error));
    setMode(null);
    setCode("");
    setRecovery(res.data?.regenerateRecoveryCodes ?? null);
    refetch({ requestPolicy: "network-only" });
  }

  const codeBox = (
    <Input aria-label="Authentication code" inputMode="text" autoComplete="one-time-code" placeholder="6-digit code" maxLength={32} value={code} onChange={(e) => setCode(e.target.value)} className="max-w-48" />
  );

  return (
    <div className="space-y-4 text-sm text-ink">
      {recovery ? (
        <div role="status" className="space-y-3 rounded-2xl border border-notice-line bg-notice p-4 text-notice-ink">
          <p className="font-semibold">Save your recovery codes now. They are shown only once.</p>
          <p>If you lose your phone, each code lets you sign in once. Keep them somewhere safe, like a password manager.</p>
          <ul className="grid grid-cols-2 gap-1 font-mono text-base sm:grid-cols-4">
            {recovery.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(recovery.join("\n")).then(() => toast.success("Copied"));
              }}
            >
              <Copy /> Copy
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const url = URL.createObjectURL(new Blob([`SoftLifeMatch recovery codes\n\n${recovery.join("\n")}\n`], { type: "text/plain" }));
                const a = document.createElement("a");
                a.href = url;
                a.download = "softlifematch-recovery-codes.txt";
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              <Download /> Download
            </Button>
            <Button size="sm" variant="accent" onClick={() => setRecovery(null)}>
              <Check /> I&apos;ve saved them
            </Button>
          </div>
        </div>
      ) : null}

      {setup ? (
        <div className="space-y-3 rounded-2xl bg-canvas p-4">
          <ol className="list-decimal space-y-1 pl-5">
            <li>Open an authenticator app (such as Google Authenticator, Microsoft Authenticator or Authy).</li>
            <li>Scan this picture, or type the key below into the app.</li>
            <li>Enter the 6-digit code the app shows.</li>
          </ol>
          <div className="flex flex-wrap items-center gap-4">
            <div role="img" aria-label="QR code for your authenticator app" className="size-48 overflow-hidden rounded-xl bg-white p-1 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: setup.qrSvg }} />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-muted">Key</p>
              <p className="break-all font-mono text-base tracking-wider">{setup.secret.match(/.{1,4}/g)?.join(" ")}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {codeBox}
            <Button variant="accent" onClick={finishSetup} disabled={confirmState.fetching || code.replace(/\s/g, "").length < 6}>
              {confirmState.fetching ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Confirm and turn on
            </Button>
            <Button variant="ghost" onClick={() => setSetup(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : enabled ? (
        <div className="space-y-3">
          <p className="flex items-center gap-2 font-semibold text-success">
            <ShieldCheck className="size-4" /> On. Signing in with your password also needs a code from your app.
          </p>
          <p className="text-ink-muted">{data?.twoFactorStatus.recoveryCodesLeft} recovery codes left.</p>
          {mode ? (
            <div className="flex flex-wrap items-center gap-2">
              {codeBox}
              {mode === "off" ? (
                <Button variant="outline" onClick={turnOff} disabled={offState.fetching || !code.trim()}>
                  Turn off
                </Button>
              ) : (
                <Button variant="accent" onClick={newCodes} disabled={newState.fetching || !code.trim()}>
                  Make new codes
                </Button>
              )}
              <Button variant="ghost" onClick={() => setMode(null)}>
                Cancel
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => { setCode(""); setMode("codes"); }}>
                New recovery codes
              </Button>
              <Button size="sm" variant="outline" onClick={() => { setCode(""); setMode("off"); }}>
                Turn off
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-ink-muted">Add a second lock. Even if someone learns your password, they can&apos;t sign in without a code from your phone.</p>
          <Button variant="accent" onClick={begin} disabled={startState.fetching}>
            {startState.fetching ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Turn on two-factor sign-in
          </Button>
        </div>
      )}
      <p className="text-xs text-ink-muted">Applies when you sign in with your email and password. If you sign in with Google, your Google account&apos;s own security protects it.</p>
    </div>
  );
}
