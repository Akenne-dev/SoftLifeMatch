import { connection } from "next/server";
import { env } from "@/server/env";
import { verifyMediaToken } from "@/server/auth/session";
import { contentTypeForPath, readLocalMedia, supabaseSignedDownload } from "@/server/services/storage";

/**
 * HTTP exception #2 — signed media downloads. URLs are minted by GraphQL
 * resolvers only after Row Level Security confirmed the viewer may see the
 * item; without a valid token nothing is served.
 */
export async function GET(request: Request, ctx: { params: Promise<{ path: string[] }> }): Promise<Response> {
  await connection();
  const { path } = await ctx.params;
  const objectPath = path.map(decodeURIComponent).join("/");
  const token = new URL(request.url).searchParams.get("t");
  const signedPath = token ? await verifyMediaToken(token, env().sessionSecret) : null;
  if (!signedPath || signedPath !== objectPath) return new Response("Not found", { status: 404 });
  try {
    if (env().storageProvider === "supabase") return Response.redirect(await supabaseSignedDownload(objectPath), 302);
    const bytes = await readLocalMedia(objectPath);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": contentTypeForPath(objectPath),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
