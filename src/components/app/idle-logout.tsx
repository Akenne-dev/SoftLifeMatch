"use client";

import { useEffect } from "react";
import { useClient, useMutation } from "urql";
import { LogoutMutation } from "@/graphql/documents/account";
import { disablePush } from "@/lib/push";

/** Members are signed out after this long without touching the app (in any open tab). */
export const IDLE_LOGOUT_MS = 60 * 60 * 1000;
const KEY = "slm-last-active";
const EVENTS = ["pointerdown", "keydown", "scroll", "touchstart", "wheel"] as const;

function lastActive(): number {
  try {
    return Number(window.localStorage.getItem(KEY)) || Date.now();
  } catch {
    return Date.now();
  }
}

/**
 * Signs the member out and returns to the landing page after an hour of inactivity.
 * Activity in any tab counts, because the timestamp is shared through localStorage.
 */
export function IdleLogout() {
  const client = useClient();
  const [, logout] = useMutation(LogoutMutation);

  useEffect(() => {
    let done = false;
    let lastWrite = 0;
    const mark = () => {
      const now = Date.now();
      if (now - lastWrite < 5000) return; // no need to write on every scroll tick
      lastWrite = now;
      try {
        window.localStorage.setItem(KEY, String(now));
      } catch {
        /* storage unavailable: this tab still tracks via lastWrite */
      }
    };
    const check = async () => {
      if (done) return;
      const idleFor = Date.now() - Math.max(lastActive(), lastWrite);
      if (idleFor < IDLE_LOGOUT_MS) return;
      done = true;
      await disablePush(client).catch(() => undefined);
      await logout({}).catch(() => undefined);
      forgetIdleClock();
      // A full page load empties every cached bit of this account.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    };
    // Coming back to a tab that slept: check first, then count it as activity.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void check().then(() => {
        if (!done) mark();
      });
    };
    void check().then(() => {
      if (!done) mark();
    });
    EVENTS.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    document.addEventListener("visibilitychange", onVisible);
    const t = window.setInterval(() => void check(), 30_000);
    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, mark));
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(t);
    };
  }, [client, logout]);

  return null;
}

/** Forget the activity clock: on logout, and whenever someone is about to sign in. */
export function forgetIdleClock() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Placed on sign-in pages so a fresh login never inherits an old, stale timestamp. */
export function ResetIdleClock() {
  useEffect(() => forgetIdleClock(), []);
  return null;
}
