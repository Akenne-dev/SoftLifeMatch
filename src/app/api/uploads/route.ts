import { env } from "@/server/env";
import { storeLocalUpload } from "@/server/services/storage";

/**
 * HTTP exception #1 — signed direct uploads (local storage provider only).
 * The browser PUTs raw bytes here using a short-lived token issued by the
 * `createUpload` GraphQL mutation. Type, size and magic bytes are verified.
 * In production (Supabase Storage) uploads go straight to Supabase instead.
 */
export async function PUT(request: Request): Promise<Response> {
  if (env().storageProvider !== "local") return Response.json({ error: "Not available" }, { status: 404 });
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return Response.json({ error: "Missing upload token" }, { status: 400 });
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > 26 * 1024 * 1024) return Response.json({ error: "File too large" }, { status: 413 });
  try {
    const bytes = new Uint8Array(await request.arrayBuffer());
    const { path } = await storeLocalUpload(token, request.headers.get("content-type") ?? "", bytes);
    return Response.json({ ok: true, path });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Upload failed" }, { status: 400 });
  }
}
