import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { SignJWT } from "jose";
import { env } from "@/server/env";
import { signUploadToken, verifyUploadToken } from "@/server/auth/session";
import { AppError, badInput } from "@/server/graphql/errors";
import { cloudinaryExists, deleteFromCloudinary, deliveryUrl, uploadToCloudinary } from "./cloudinary";
import { cacheForget } from "./mediaCache";
import { reportError } from "./observability";

/**
 * Media storage with signed, short-lived upload and download URLs.
 *
 *   1. createUploadTarget(): validates purpose, MIME type and size, and returns
 *      a signed upload URL bound to one path (10-minute expiry).
 *   2. The browser sends the bytes to /api/uploads, which checks them and stores
 *      them in Cloudinary or on local disk (or, with Supabase Storage, the browser
 *      uploads straight to Supabase).
 *   3. confirmUpload(token): the GraphQL mutation verifies the token and that
 *      the object exists before recording it in the database.
 *
 * Downloads always go through /api/media/<path>?t=<signed token>. Tokens are
 * only issued by resolvers after RLS has confirmed the viewer may see the item.
 */

export type UploadPurpose = "PROFILE_PHOTO" | "VERIFICATION" | "MESSAGE_MEDIA" | "VOICE_INTRO" | "ACTIVITY_IMAGE" | "COVER_PHOTO";

const RULES: Record<UploadPurpose, { types: Record<string, string>; maxBytes: number }> = {
  PROFILE_PHOTO: { types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }, maxBytes: 8 * 1024 * 1024 },
  VERIFICATION: { types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }, maxBytes: 8 * 1024 * 1024 },
  ACTIVITY_IMAGE: { types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }, maxBytes: 8 * 1024 * 1024 },
  COVER_PHOTO: { types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }, maxBytes: 8 * 1024 * 1024 },
  VOICE_INTRO: { types: { "audio/webm": "webm", "audio/mp4": "m4a", "audio/mpeg": "mp3" }, maxBytes: 1024 * 1024 },
  MESSAGE_MEDIA: {
    types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "audio/webm": "webm", "audio/mpeg": "mp3", "audio/mp4": "m4a" },
    maxBytes: 8 * 1024 * 1024,
  },
};

export interface UploadTarget {
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  token: string;
  path: string;
  maxBytes: number;
  expiresAt: string;
}

export function uploadRules(purpose: UploadPurpose) {
  return RULES[purpose];
}

function localRoot(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), env().LOCAL_UPLOAD_DIR);
}

function safeLocalPath(objectPath: string): string {
  const root = localRoot();
  const full = path.resolve(/*turbopackIgnore: true*/ root, objectPath);
  if (!full.startsWith(root + path.sep)) throw new Error("Invalid storage path");
  return full;
}

async function supabaseAdmin() {
  const { createClient } = await import("@supabase/supabase-js");
  const e = env();
  return createClient(e.NEXT_PUBLIC_SUPABASE_URL as string, e.SUPABASE_SERVICE_ROLE_KEY as string, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function createUploadTarget(input: { userId: string; purpose: UploadPurpose; contentType: string; sizeBytes: number }): Promise<UploadTarget> {
  const rule = RULES[input.purpose];
  const ext = rule.types[input.contentType];
  if (!ext) throw badInput(`That file type isn't supported here. Allowed: ${Object.keys(rule.types).join(", ")}.`);
  if (input.sizeBytes <= 0 || input.sizeBytes > rule.maxBytes) {
    throw badInput(`Files can be up to ${Math.round(rule.maxBytes / 1024 / 1024)} MB.`);
  }
  const objectPath = `${input.purpose.toLowerCase()}/${input.userId}/${randomUUID()}.${ext}`;
  const e = env();
  if (e.storageProvider === "cloudinary" && !e.cloudinary) {
    throw new AppError("NOT_CONFIGURED", "Photo uploads aren't set up correctly yet. Please try again later.");
  }
  const token = await signUploadToken(
    { userId: input.userId, path: objectPath, contentType: input.contentType, maxBytes: rule.maxBytes, purpose: input.purpose },
    e.sessionSecret,
  );
  const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();

  if (e.storageProvider === "supabase") {
    const admin = await supabaseAdmin();
    const { data, error } = await admin.storage.from(e.SUPABASE_STORAGE_BUCKET).createSignedUploadUrl(objectPath);
    if (error || !data) throw new Error(`Supabase Storage signed upload failed: ${error?.message ?? "unknown"}`);
    return { uploadUrl: data.signedUrl, method: "PUT", headers: { "Content-Type": input.contentType }, token, path: objectPath, maxBytes: rule.maxBytes, expiresAt };
  }

  return {
    uploadUrl: `/api/uploads?token=${encodeURIComponent(token)}`,
    method: "PUT",
    headers: { "Content-Type": input.contentType },
    token,
    path: objectPath,
    maxBytes: rule.maxBytes,
    expiresAt,
  };
}

/** Magic-byte sniffing: the declared Content-Type must match the actual bytes. */
export function sniffMatches(contentType: string, bytes: Uint8Array): boolean {
  const b = bytes;
  const ascii = (start: number, len: number) => String.fromCharCode(...b.slice(start, start + len));
  switch (contentType) {
    case "image/jpeg":
      return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case "image/png":
      return b[0] === 0x89 && ascii(1, 3) === "PNG";
    case "image/webp":
      return ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP";
    case "video/webm":
    case "audio/webm":
      return b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
    case "video/mp4":
    case "audio/mp4":
      return ascii(4, 4) === "ftyp";
    case "audio/mpeg":
      return ascii(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
    case "audio/ogg":
      return ascii(0, 4) === "OggS";
    default:
      return false;
  }
}

/** Upload handler body for Cloudinary and local disk (called by the /api/uploads route). */
export async function storeUpload(token: string, contentType: string, bytes: Uint8Array): Promise<{ path: string }> {
  const claims = await verifyUploadToken(token, env().sessionSecret);
  if (!claims) throw badInput("This upload link has expired. Please try again.");
  if (claims.contentType !== contentType) throw badInput("The file type doesn't match the upload request.");
  if (bytes.byteLength === 0 || bytes.byteLength > claims.maxBytes) throw badInput("The file is too large.");
  if (!sniffMatches(contentType, bytes)) throw badInput("The file contents don't match its type.");
  const { storageProvider, cloudinary } = env();
  if (storageProvider === "cloudinary") {
    if (!cloudinary) throw new AppError("NOT_CONFIGURED", "Photo uploads aren't set up correctly yet. Please try again later.");
    await uploadToCloudinary(cloudinary, claims.path, contentType, bytes);
    return { path: claims.path };
  }
  const full = safeLocalPath(claims.path);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes, { flag: "wx" });
  return { path: claims.path };
}

export async function confirmUpload(token: string, expectedUserId: string, purposes: UploadPurpose[]): Promise<{ path: string; contentType: string }> {
  const e = env();
  const claims = await verifyUploadToken(token, e.sessionSecret);
  if (!claims || claims.userId !== expectedUserId || !purposes.includes(claims.purpose as UploadPurpose)) {
    throw badInput("This upload couldn't be confirmed. Please upload the file again.");
  }
  if (e.storageProvider === "supabase") {
    const admin = await supabaseAdmin();
    const dir = path.posix.dirname(claims.path);
    const { data } = await admin.storage.from(e.SUPABASE_STORAGE_BUCKET).list(dir, { search: path.posix.basename(claims.path) });
    if (!data || data.length === 0) throw badInput("We couldn't find the uploaded file. Please try again.");
  } else if (e.storageProvider === "cloudinary" && e.cloudinary) {
    if (!(await cloudinaryExists(e.cloudinary, claims.path))) throw badInput("We couldn't find the uploaded file. Please try again.");
  } else {
    try {
      await stat(safeLocalPath(claims.path));
    } catch {
      throw badInput("We couldn't find the uploaded file. Please try again.");
    }
  }
  return { path: claims.path, contentType: claims.contentType };
}

/** Media links stay the same for six hours, so browsers can reuse pictures they already have. */
export const MEDIA_LINK_SECONDS = 6 * 3600;

/** Deterministic token per six-hour window so browsers can cache media URLs. */
export async function mediaUrl(objectPath: string | null | undefined): Promise<string | null> {
  if (!objectPath || objectPath.startsWith("generated:")) return null;
  const window = MEDIA_LINK_SECONDS;
  const exp = (Math.floor(Date.now() / 1000 / window) + 2) * window;
  const token = await new SignJWT({ path: objectPath })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("softlifematch")
    .setAudience("softlifematch-media")
    .setExpirationTime(exp)
    .sign(new TextEncoder().encode(env().sessionSecret));
  return `/api/media/${objectPath}?t=${token}`;
}

/** Picture widths the app asks for. Anything else is rounded up to one of these. */
export const MEDIA_WIDTHS = [96, 160, 320, 480, 640, 960, 1280, 1920] as const;

/**
 * Reads a stored file. With `width`, Cloudinary sends a resized WebP copy instead of the original,
 * which is far smaller for avatars and cards.
 */
export async function readMedia(objectPath: string, as?: string, width?: number): Promise<Uint8Array<ArrayBuffer>> {
  const { storageProvider, cloudinary } = env();
  if (storageProvider === "cloudinary" && cloudinary) {
    const res = await fetch(width ? deliveryUrl(cloudinary, objectPath, "webp", `c_limit,w_${width},q_auto`) : deliveryUrl(cloudinary, objectPath, as));
    if (!res.ok) throw new Error(`Cloudinary download failed (${res.status})`);
    return new Uint8Array(await res.arrayBuffer());
  }
  return new Uint8Array(await readFile(safeLocalPath(objectPath)));
}

/** Best effort: removes stored files after their database rows are gone. */
export async function deleteMedia(objectPaths: string[]): Promise<void> {
  const e = env();
  for (const objectPath of objectPaths) {
    if (!objectPath || objectPath.startsWith("generated:")) continue;
    cacheForget(objectPath);
    try {
      if (e.storageProvider === "cloudinary" && e.cloudinary) await deleteFromCloudinary(e.cloudinary, objectPath);
      else if (e.storageProvider === "supabase") await (await supabaseAdmin()).storage.from(e.SUPABASE_STORAGE_BUCKET).remove([objectPath]);
      else await rm(safeLocalPath(objectPath), { force: true });
    } catch (error) {
      reportError(error, { area: "storage" });
    }
  }
}

export async function supabaseSignedDownload(objectPath: string): Promise<string> {
  const admin = await supabaseAdmin();
  const { data, error } = await admin.storage.from(env().SUPABASE_STORAGE_BUCKET).createSignedUrl(objectPath, 300);
  if (error || !data) throw new Error("Could not sign download URL");
  return data.signedUrl;
}

export function contentTypeForPath(p: string): string {
  const ext = p.split(".").pop() ?? "";
  return (
    {
      jpg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
      mp4: "video/mp4",
      webm: "audio/webm",
      mp3: "audio/mpeg",
      m4a: "audio/mp4",
      ogg: "audio/ogg",
    }[ext] ?? "application/octet-stream"
  );
}

/** Avatar seed for generated artwork when no real photo exists. */
export function avatarSeedFor(userId: string, storagePath?: string | null): string {
  if (storagePath?.startsWith("generated:")) return storagePath.slice("generated:".length);
  return userId;
}
