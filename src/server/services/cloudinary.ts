import "server-only";
import { createHash } from "node:crypto";
import type { CloudinaryConfig } from "@/server/env";

/**
 * Cloudinary over its REST API (https://cloudinary.com/documentation/upload_images
 * #generating_authentication_signatures). Files are uploaded as "authenticated"
 * assets, so their addresses only work with a signature made with the API secret.
 * The browser never sees that signature: /api/media fetches the file for it.
 */

type ResourceType = "image" | "video";

/** Cloudinary files audio under "video". */
function resourceType(objectPath: string): ResourceType {
  return /\.(jpg|png|webp)$/.test(objectPath) ? "image" : "video";
}

function publicId(objectPath: string): string {
  return `softlifematch/${objectPath.replace(/\.[a-z0-9]+$/, "")}`;
}

/** SHA-1 of the alphabetically sorted parameters followed by the secret. */
export function signParams(params: Record<string, string>, apiSecret: string): string {
  const payload = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(payload + apiSecret).digest("hex");
}

/** `as` asks Cloudinary for another format (it converts audio on the fly), e.g. "mp3" so every phone can play a voice note. */
export function deliveryUrl(config: CloudinaryConfig, objectPath: string, as?: string, transformation?: string): string {
  const file = `softlifematch/${as ? objectPath.replace(/\.[a-z0-9]+$/, `.${as}`) : objectPath}`;
  // The signature covers the transformation too (e.g. "c_limit,w_640,q_auto"), so sizes can't be tampered with.
  const signed = transformation ? `${transformation}/${file}` : file;
  const signature = createHash("sha1").update(signed + config.apiSecret).digest("base64url").slice(0, 8);
  return `https://res.cloudinary.com/${config.cloudName}/${resourceType(objectPath)}/authenticated/s--${signature}--/${signed}`;
}

async function call(config: CloudinaryConfig, objectPath: string, action: "upload" | "destroy", params: Record<string, string>, file?: Blob): Promise<unknown> {
  const signed = { ...params, public_id: publicId(objectPath), timestamp: String(Math.floor(Date.now() / 1000)), type: "authenticated" };
  const form = new FormData();
  for (const [k, v] of Object.entries(signed)) form.set(k, v);
  form.set("api_key", config.apiKey);
  form.set("signature", signParams(signed, config.apiSecret));
  if (file) form.set("file", file, "upload");
  const res = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/${resourceType(objectPath)}/${action}`, { method: "POST", body: form });
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  if (!res.ok) throw new Error(`Cloudinary ${action} failed (${res.status}): ${body?.error?.message ?? "no details"}`);
  return body;
}

export async function uploadToCloudinary(config: CloudinaryConfig, objectPath: string, contentType: string, bytes: Uint8Array): Promise<void> {
  await call(config, objectPath, "upload", {}, new Blob([bytes.slice()], { type: contentType }));
}

export async function deleteFromCloudinary(config: CloudinaryConfig, objectPath: string): Promise<void> {
  await call(config, objectPath, "destroy", { invalidate: "true" });
}

export async function cloudinaryExists(config: CloudinaryConfig, objectPath: string): Promise<boolean> {
  const res = await fetch(deliveryUrl(config, objectPath), { method: "HEAD" });
  return res.ok;
}
