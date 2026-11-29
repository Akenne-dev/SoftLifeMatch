import { GraphQLError } from "graphql";
import { env } from "@/server/env";
import { reportError } from "@/server/services/observability";
import { storeUpload } from "@/server/services/storage";

/**
 * HTTP exception #1 — signed uploads (Cloudinary and local storage).
 * The browser PUTs raw bytes here using a short-lived token issued by the
 * `createUpload` GraphQL mutation. Type, size and magic bytes are verified before
 * anything is stored. (Supabase Storage receives uploads directly instead.)
 */
export async function PUT(request: Request): Promise<Response> {
  if (env().storageProvider === "supabase") return Response.json({ error: "Not available" }, { status: 404 });
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return Response.json({ error: "Missing upload token" }, { status: 400 });
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > 26 * 1024 * 1024) return Response.json({ error: "File too large" }, { status: 413 });
  try {
    const bytes = new Uint8Array(await request.arrayBuffer());
    const { path } = await storeUpload(token, request.headers.get("content-type") ?? "", bytes);
    return Response.json({ ok: true, path });
  } catch (error) {
    if (error instanceof GraphQLError) return Response.json({ error: error.message }, { status: 400 });
    reportError(error, { area: "uploads" });
    return Response.json({ error: "We couldn't save that file. Please try again." }, { status: 502 });
  }
}
