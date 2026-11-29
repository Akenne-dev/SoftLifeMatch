"use client";

import type { Client } from "urql";
import { CreateUploadMutation } from "@/graphql/documents/engage";
import { errorMessage } from "@/graphql/client";
import type { UploadPurpose } from "@/graphql/generated/graphql";

const MAX_EDGE = 1600;

/** Phone photos are often larger than the limit, so big images are resized before sending. */
async function shrinkImage(file: File): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size <= 1_500_000) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob && blob.size < file.size ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/**
 * Signed upload:
 *   1. ask GraphQL for a short-lived upload URL bound to this file's type & size
 *   2. PUT the bytes to that URL (never through GraphQL)
 *   3. return the token so a GraphQL mutation can confirm and attach the file
 */
export async function uploadFile(client: Client, original: File, purpose: UploadPurpose): Promise<string> {
  const file = await shrinkImage(original);
  const res = await client.mutation(CreateUploadMutation, { input: { purpose, contentType: file.type, sizeBytes: file.size } }).toPromise();
  if (res.error || !res.data) throw new Error(errorMessage(res.error, "Couldn't start the upload."));
  const target = res.data.createUpload;
  const headers = Object.fromEntries(target.headers.map((h) => [h.name, h.value]));
  const put = await fetch(target.uploadUrl, { method: target.method, headers, body: file, credentials: "same-origin" });
  if (!put.ok) {
    const body = (await put.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? "Upload failed. Please try again.");
  }
  return target.token;
}
