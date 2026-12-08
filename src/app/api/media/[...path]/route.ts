import { connection } from "next/server";
import { env } from "@/server/env";
import { verifyMediaToken } from "@/server/auth/session";
import { contentTypeForPath, readMedia, supabaseSignedDownload } from "@/server/services/storage";

/** Voice notes recorded in Chrome are WebM, which iPhones can't play. Cloudinary converts them to MP3. */
const CONVERT_TO_MP3 = /\.(webm|ogg)$/;

/**
 * HTTP exception #2 — signed media downloads. URLs are minted by GraphQL
 * resolvers only after Row Level Security confirmed the viewer may see the
 * item; without a valid token nothing is served.
 *
 * Byte ranges are supported: Safari won't play audio or video without them.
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
    let bytes: Uint8Array<ArrayBuffer>;
    let type = contentTypeForPath(objectPath);
    if (env().storageProvider === "cloudinary" && CONVERT_TO_MP3.test(objectPath)) {
      try {
        bytes = await readMedia(objectPath, "mp3");
        type = "audio/mpeg";
      } catch {
        bytes = await readMedia(objectPath);
      }
    } else {
      bytes = await readMedia(objectPath);
    }
    const headers: Record<string, string> = {
      "Content-Type": type,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
      "Accept-Ranges": "bytes",
    };
    const range = request.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
    if (range && (range[1] || range[2])) {
      const size = bytes.byteLength;
      let start = range[1] ? Number(range[1]) : size - Number(range[2]);
      let end = range[1] && range[2] ? Number(range[2]) : size - 1;
      start = Math.max(0, start);
      end = Math.min(end, size - 1);
      if (start > end || start >= size) {
        return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
      }
      return new Response(bytes.slice(start, end + 1), {
        status: 206,
        headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
      });
    }
    return new Response(bytes, { headers: { ...headers, "Content-Length": String(bytes.byteLength) } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
