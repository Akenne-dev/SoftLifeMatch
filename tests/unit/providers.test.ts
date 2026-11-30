import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { env, parseCloudinaryUrl, resetEnvForTests } from "@/server/env";
import { deliveryUrl, signParams, uploadToCloudinary } from "@/server/services/cloudinary";
import { parseSender, sendEmail } from "@/server/services/email";
import { createUploadTarget } from "@/server/services/storage";

const config = parseCloudinaryUrl("cloudinary://123456:s3cret@demo-cloud");

describe("Cloudinary", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reads the address copied from the Cloudinary console", () => {
    expect(config).toEqual({ apiKey: "123456", apiSecret: "s3cret", cloudName: "demo-cloud" });
    expect(parseCloudinaryUrl("CLOUDINARY_URL=cloudinary://1:2@x").cloudName).toBe("x");
    expect(() => parseCloudinaryUrl("https://example.com")).toThrow(/should look like/);
  });

  it("signs the sorted parameters followed by the secret", () => {
    expect(signParams({ timestamp: "1", public_id: "a" }, "s")).toBe(createHash("sha1").update("public_id=a&timestamp=1s").digest("hex"));
  });

  it("uploads privately and never sends the secret", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ ok: true }));
    await uploadToCloudinary(config, "profile_photo/u/p.jpg", "image/jpeg", new Uint8Array([0xff, 0xd8, 0xff]));
    const [url, init] = spy.mock.calls[0]!;
    expect(url).toBe("https://api.cloudinary.com/v1_1/demo-cloud/image/upload");
    const form = init!.body as FormData;
    expect(form.get("type")).toBe("authenticated");
    expect(form.get("public_id")).toBe("softlifematch/profile_photo/u/p");
    expect([...form.values()].map(String)).not.toContain("s3cret");
    const signed = { public_id: String(form.get("public_id")), timestamp: String(form.get("timestamp")), type: "authenticated" };
    expect(form.get("signature")).toBe(signParams(signed, "s3cret"));
  });

  it("reports a refused upload", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ error: { message: "Invalid Signature" } }, { status: 401 }));
    await expect(uploadToCloudinary(config, "profile_photo/u/p.png", "image/png", new Uint8Array([1]))).rejects.toThrow(/401.*Invalid Signature/);
  });

  it("builds signed delivery addresses", () => {
    expect(deliveryUrl(config, "profile_photo/u/p.jpg")).toMatch(/^https:\/\/res\.cloudinary\.com\/demo-cloud\/image\/authenticated\/s--[\w-]{8}--\/softlifematch\/profile_photo\/u\/p\.jpg$/);
  });
});

describe("a mistyped photo setting", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    process.env.CLOUDINARY_URL = "";
    process.env.STORAGE_PROVIDER = "local";
    resetEnvForTests();
  });

  it("keeps the site running and refuses uploads without revealing the secret", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    process.env.CLOUDINARY_URL = "cloudinary://123456:s3cret-value"; // the cloud name is missing
    delete process.env.STORAGE_PROVIDER;
    resetEnvForTests();
    expect(env()).toMatchObject({ storageProvider: "cloudinary", cloudinary: null });
    await expect(createUploadTarget({ userId: "u", purpose: "PROFILE_PHOTO", contentType: "image/png", sizeBytes: 10 })).rejects.toThrow(/aren't set up correctly/);
    expect(warn.mock.calls.flat().join(" ")).toMatch(/CLOUDINARY_URL/);
    expect(warn.mock.calls.flat().join(" ")).not.toContain("s3cret-value");
  });
});

describe("email", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    process.env.BREVO_API_KEY = "test-brevo-key";
    resetEnvForTests();
  });

  it("splits the sender into a name and an address", () => {
    expect(parseSender("SoftLifeMatch <team@example.com>")).toEqual({ name: "SoftLifeMatch", email: "team@example.com" });
    expect(parseSender("team@example.com")).toEqual({ name: "SoftLifeMatch", email: "team@example.com" });
  });

  it("says so when no provider is set up", async () => {
    process.env.BREVO_API_KEY = "";
    resetEnvForTests();
    expect(await sendEmail("a@example.com", "s", "<p>h</p>", "h")).toEqual({ configured: false, delivered: false });
  });

  it("reports a rejected message honestly", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ message: "unauthorized" }, { status: 401 }));
    expect(await sendEmail("a@example.com", "s", "<p>h</p>", "h")).toEqual({ configured: true, delivered: false });
  });
});
