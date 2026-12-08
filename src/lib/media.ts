/**
 * Asks for a picture at about the size it is shown (doubled for sharp phone screens),
 * instead of the full upload. Only our own media links can be resized; others are left as they are.
 */
export function sized(url: string | null | undefined, cssWidth: number): string | undefined {
  if (!url) return undefined;
  if (!url.startsWith("/api/media/")) return url;
  const w = Math.min(1920, Math.max(96, Math.round(cssWidth * 2)));
  return `${url}${url.includes("?") ? "&" : "?"}w=${w}`;
}
