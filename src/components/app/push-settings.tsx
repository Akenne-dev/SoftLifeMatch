"use client";

import { BellRing, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useClient, useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { SendTestPushMutation } from "@/graphql/documents/push";
import { disablePush, enablePush, pushState, type PushState } from "@/lib/push";

const DISMISSED = "slm_push_prompt_dismissed";
const IOS_STEPS = "On iPhone or iPad: open this site in Safari, tap Share, choose “Add to Home Screen”, then open SoftLife from your home screen and turn notifications on there.";

export function usePush() {
  const client = useClient();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void pushState().then((s) => live && setState(s));
    return () => {
      live = false;
    };
  }, []);

  async function change(on: boolean) {
    setBusy(true);
    try {
      if (on) {
        const next = await enablePush(client);
        setState(next);
        if (next === "on") toast.success("Notifications are on for this device");
      } else {
        await disablePush(client);
        setState("off");
      }
    } catch (error) {
      toast.error((error as Error).message || "Couldn't change notifications.");
    } finally {
      setBusy(false);
    }
  }

  return { state, busy, change };
}

/** The notifications card in Settings, for this device. */
export function PushSettings() {
  const { state, busy, change } = usePush();
  const [testState, sendTest] = useMutation(SendTestPushMutation);
  if (!state) return null;
  const explanation: Record<PushState, string> = {
    on: "This device shows a notification, with your phone's notification sound, for messages, matches, likes, gifts and updates. Message text is never shown.",
    off: "Get a notification, with your phone's notification sound, for messages, matches, likes, gifts and updates, even when SoftLifeMatch is closed.",
    blocked: "Notifications are blocked for this site. Allow them in your browser or phone settings, then reload this page.",
    "ios-install": IOS_STEPS,
    unsupported: "This browser can't show notifications. Try Chrome, Edge, Firefox or Safari.",
  };

  return (
    <Card id="notifications">
      <CardHeader title="Phone notifications" description={explanation[state]} />
      <CardBody className="flex flex-wrap gap-2">
        {state === "off" ? (
          <Button variant="accent" onClick={() => change(true)} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <BellRing />} Turn on notifications
          </Button>
        ) : null}
        {state === "on" ? (
          <>
            <Button
              variant="soft"
              disabled={testState.fetching}
              onClick={async () => {
                const res = await sendTest({});
                if (res.error) toast.error(errorMessage(res.error));
                else toast.success("Test sent. It should arrive in a few seconds.");
              }}
            >
              <BellRing /> Send a test
            </Button>
            <Button variant="outline" onClick={() => change(false)} disabled={busy}>
              Turn off
            </Button>
          </>
        ) : null}
      </CardBody>
    </Card>
  );
}

/** A one-time invitation on the home screen. Hidden once on, blocked or dismissed. */
export function PushPrompt() {
  const { state, busy, change } = usePush();
  const [dismissed, setDismissed] = useState(() => typeof window !== "undefined" && window.localStorage.getItem(DISMISSED) === "1");
  if (dismissed || (state !== "off" && state !== "ios-install")) return null;

  return (
    <Card className="flex flex-wrap items-center gap-3 p-4">
      <BellRing className="size-5 shrink-0 text-accent-ink" />
      <p className="min-w-0 flex-1 basis-56 text-sm text-ink">{state === "off" ? "Don't miss a message or a match. Turn on notifications for this device." : IOS_STEPS}</p>
      {state === "off" ? (
        <Button size="sm" variant="accent" onClick={() => change(true)} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null} Turn on
        </Button>
      ) : null}
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Not now"
        onClick={() => {
          window.localStorage.setItem(DISMISSED, "1");
          setDismissed(true);
        }}
      >
        <X />
      </Button>
    </Card>
  );
}
