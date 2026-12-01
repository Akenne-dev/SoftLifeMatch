"use client";

import type { Client } from "urql";
import { errorMessage } from "@/graphql/client";
import { PushPublicKeyQuery, RemovePushSubscriptionMutation, SavePushSubscriptionMutation } from "@/graphql/documents/push";

export type PushState = "unsupported" | "ios-install" | "blocked" | "off" | "on";

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function pushState(): Promise<PushState> {
  if (!supported()) {
    // iPhones only allow notifications once the site is on the home screen.
    return /iPhone|iPad|iPod/.test(navigator.userAgent) ? "ios-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && (await currentSubscription()) ? "on" : "off";
}

async function save(client: Client, subscription: PushSubscription): Promise<void> {
  const { endpoint, keys } = subscription.toJSON();
  const res = await client.mutation(SavePushSubscriptionMutation, { input: { endpoint: endpoint!, p256dh: keys!.p256dh!, auth: keys!.auth! } }).toPromise();
  if (res.error) throw new Error(errorMessage(res.error));
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const raw = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Must run from a tap or click, or the browser won't ask for permission. */
export async function enablePush(client: Client): Promise<PushState> {
  if ((await Notification.requestPermission()) !== "granted") return pushState();
  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const key = await client.query(PushPublicKeyQuery, {}, { requestPolicy: "network-only" }).toPromise();
  if (!key.data) throw new Error(errorMessage(key.error, "Couldn't turn notifications on."));
  // A subscription made with an earlier key would be refused, so start afresh.
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key.data.pushPublicKey) });
  await save(client, subscription);
  return "on";
}

export async function disablePush(client: Client): Promise<void> {
  if (!supported()) return;
  const subscription = await currentSubscription();
  if (!subscription) return;
  await client.mutation(RemovePushSubscriptionMutation, { endpoint: subscription.endpoint }).toPromise();
  await subscription.unsubscribe();
}

/** Keeps the server's record pointing at whoever is signed in on this device. */
export async function syncPush(client: Client): Promise<void> {
  if (!supported() || Notification.permission !== "granted") return;
  const subscription = await currentSubscription();
  if (subscription) await save(client, subscription);
}
