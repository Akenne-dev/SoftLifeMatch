"use client";

import type { Client } from "urql";
import { CreateUploadMutation } from "@/graphql/documents/engage";
import { errorMessage } from "@/graphql/client";
import type { UploadPurpose } from "@/graphql/generated/graphql";

/**
 * Signed direct upload:
 *   1. ask GraphQL for a short-lived upload URL bound to this file's type & size
 *   2. PUT the bytes straight to storage (never through GraphQL)
 *   3. return the token so a GraphQL mutation can confirm and attach the file
 */
export async function uploadFile(client: Client, file: File, purpose: UploadPurpose): Promise<string> {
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
