import { jwtVerify, SignJWT } from "jose";

/**
 * Signed session tokens for the local auth provider: an HS256 JWT in an
 * httpOnly, SameSite=Lax cookie. The token only identifies the user; every
 * request re-loads the account so suspensions and bans apply immediately.
 */
export const SESSION_COOKIE = "slm_session";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const ISSUER = "softlifematch";
const AUDIENCE = "softlifematch-web";

function key(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signSession(userId: string, secret: string, ttlSeconds = SESSION_TTL_SECONDS): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(key(secret));
}

export async function verifySession(token: string, secret: string): Promise<{ userId: string; issuedAt: number } | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { issuer: ISSUER, audience: AUDIENCE, algorithms: ["HS256"] });
    if (typeof payload.sub !== "string") return null;
    return { userId: payload.sub, issuedAt: payload.iat ?? 0 };
  } catch {
    return null;
  }
}

/** Short-lived signed tokens for uploads (path + constraints bound into the token). */
export async function signUploadToken(
  claims: { userId: string; path: string; contentType: string; maxBytes: number; purpose: string },
  secret: string,
): Promise<string> {
  return new SignJWT({ path: claims.path, ct: claims.contentType, max: claims.maxBytes, purpose: claims.purpose })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.userId)
    .setIssuer(ISSUER)
    .setAudience("softlifematch-upload")
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(key(secret));
}

export async function verifyUploadToken(
  token: string,
  secret: string,
): Promise<{ userId: string; path: string; contentType: string; maxBytes: number; purpose: string } | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { issuer: ISSUER, audience: "softlifematch-upload", algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.path !== "string" || typeof payload.ct !== "string") return null;
    return {
      userId: payload.sub,
      path: payload.path,
      contentType: payload.ct,
      maxBytes: Number(payload.max),
      purpose: String(payload.purpose),
    };
  } catch {
    return null;
  }
}

/** Short-lived signed media URLs: private photos are never served without one. */
export async function signMediaToken(path: string, secret: string, ttlSeconds = 3600): Promise<string> {
  return new SignJWT({ path })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setAudience("softlifematch-media")
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(key(secret));
}

export async function verifyMediaToken(token: string, secret: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { issuer: ISSUER, audience: "softlifematch-media", algorithms: ["HS256"] });
    return typeof payload.path === "string" ? payload.path : null;
  } catch {
    return null;
  }
}
