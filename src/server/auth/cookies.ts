/**
 * Request-scoped cookie jar. Resolvers read incoming cookies and queue
 * Set-Cookie headers; a Yoga plugin attaches them to the HTTP response.
 * Framework-independent, so integration tests can drive the real server.
 */
export interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "lax" | "strict" | "none";
  path?: string;
  maxAge?: number;
  domain?: string;
}

export class CookieJar {
  private readonly incoming: Map<string, string>;
  private readonly outgoing = new Map<string, string>();

  constructor(cookieHeader: string | null) {
    this.incoming = new Map();
    for (const part of (cookieHeader ?? "").split(";")) {
      const idx = part.indexOf("=");
      if (idx <= 0) continue;
      const name = part.slice(0, idx).trim();
      const value = part.slice(idx + 1).trim();
      try {
        this.incoming.set(name, decodeURIComponent(value));
      } catch {
        this.incoming.set(name, value);
      }
    }
  }

  get(name: string): string | undefined {
    return this.incoming.get(name);
  }

  all(): { name: string; value: string }[] {
    return [...this.incoming.entries()].map(([name, value]) => ({ name, value }));
  }

  set(name: string, value: string, options: CookieOptions = {}): void {
    const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${options.path ?? "/"}`];
    if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.floor(options.maxAge)}`);
    if (options.domain) parts.push(`Domain=${options.domain}`);
    if (options.httpOnly ?? true) parts.push("HttpOnly");
    if (options.secure) parts.push("Secure");
    parts.push(`SameSite=${(options.sameSite ?? "lax").replace(/^./, (c) => c.toUpperCase())}`);
    this.outgoing.set(name, parts.join("; "));
    this.incoming.set(name, value);
  }

  delete(name: string, options: CookieOptions = {}): void {
    this.set(name, "", { ...options, maxAge: 0 });
    this.incoming.delete(name);
  }

  setCookieHeaders(): string[] {
    return [...this.outgoing.values()];
  }
}
