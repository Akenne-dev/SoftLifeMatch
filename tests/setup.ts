// Deterministic, credential-free environment for every test run.
Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_PROVIDER: "pglite",
  DEMO_MODE: "true",
  AUTH_PROVIDER: "local",
  STORAGE_PROVIDER: "local",
  SESSION_SECRET: "test-session-secret-0123456789-abcdefghijklmnop",
  APP_URL: "http://localhost:3000",
  OPENAI_API_KEY: "",
  PAYSTACK_SECRET_KEY: "",
  RESEND_API_KEY: "",
});
