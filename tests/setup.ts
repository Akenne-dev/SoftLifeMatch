// Deterministic, credential-free environment for every test run.
Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_PROVIDER: "pglite",
  AUTH_PROVIDER: "local",
  STORAGE_PROVIDER: "local",
  SESSION_SECRET: "test-session-secret-0123456789-abcdefghijklmnop",
  APP_URL: "http://localhost:3000",
  OPENAI_API_KEY: "",
  PAYSTACK_SECRET_KEY: "",
  RESEND_API_KEY: "",
  // Pretend providers: nothing leaves the machine (see the fetch stand-in below).
  BREVO_API_KEY: "test-brevo-key",
  SMS_PROVIDER: "termii",
  TERMII_API_KEY: "test-termii-key",
  CLOUDINARY_URL: "",
  GOOGLE_CLIENT_ID: "test-client.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "test-google-secret",
  ADMIN_EMAILS: "boss@example.com",
});

/** Emails and text messages the app "sent" during a test. */
export {};

declare global {
  var __outbox: { to: string; text: string }[];
}
globalThis.__outbox = [];
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith("https://api.brevo.com/")) {
    const body = JSON.parse(String(init?.body)) as { to: { email: string }[]; textContent: string };
    globalThis.__outbox.push({ to: body.to[0]!.email, text: body.textContent });
    return Response.json({ messageId: "test" }, { status: 201 });
  }
  if (url.startsWith("https://api.ng.termii.com/")) {
    const body = JSON.parse(String(init?.body)) as { to: string; sms: string };
    globalThis.__outbox.push({ to: `+${body.to}`, text: body.sms });
    return Response.json({ message: "ok" });
  }
  return realFetch(input, init);
}) as typeof fetch;
