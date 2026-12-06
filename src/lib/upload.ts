"use client";

import type { Client } from "urql";
import { CreateUploadMutation } from "@/graphql/documents/engage";
import { errorMessage } from "@/graphql/client";
import type { UploadPurpose } from "@/graphql/generated/graphql";

const MAX_EDGE = 2000;

/** Phone photos are often larger than the limit, so big images are resized before sending. */
async function shrinkImage(file: File): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size <= 1_500_000) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const targetW = Math.round(bitmap.width * scale);
    const targetH = Math.round(bitmap.height * scale);
    // One big jump down looks jagged. Halving until close, then a final step, keeps the detail.
    let source: CanvasImageSource = bitmap;
    let w = bitmap.width;
    let h = bitmap.height;
    while (w / 2 > targetW) {
      const step = document.createElement("canvas");
      step.width = Math.round(w / 2);
      step.height = Math.round(h / 2);
      const sc = step.getContext("2d")!;
      sc.imageSmoothingEnabled = true;
      sc.imageSmoothingQuality = "high";
      sc.drawImage(source, 0, 0, step.width, step.height);
      source = step;
      w = step.width;
      h = step.height;
    }
    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, targetW, targetH);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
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
