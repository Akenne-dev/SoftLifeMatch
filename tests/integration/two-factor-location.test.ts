import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { codeAt, STEP_SECONDS } from "@/server/auth/totp";
import { createTestApp, ONBOARD, REGISTER, registerAndOnboard, uniqueEmail, type TestApp } from "../helpers/app";

const LOGIN = `mutation($i: LoginInput!) { login(input: $i) { viewer { id } } }`;
const PASSWORD = "softlife-pass-123";

describe("two-factor sign-in", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  async function turnOn(name: string) {
    const { client, email } = await registerAndOnboard(app, { name });
    const setup = await client.ok<{ startTwoFactorSetup: { secret: string; qrSvg: string; otpauthUrl: string } }>(`mutation { startTwoFactorSetup { secret qrSvg otpauthUrl } }`);
    const { secret, qrSvg, otpauthUrl } = setup.startTwoFactorSetup;
    expect(qrSvg).toContain("<svg");
    expect(otpauthUrl).toContain(`secret=${secret}`);
    // Not on until a correct code is entered.
    expect((await client.ok<{ twoFactorStatus: { enabled: boolean } }>(`{ twoFactorStatus { enabled } }`)).twoFactorStatus.enabled).toBe(false);
    const wrong = await client.gql(`mutation { confirmTwoFactorSetup(code: "000000") }`);
    expect(wrong.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    const codes = (await client.ok<{ confirmTwoFactorSetup: string[] }>(`mutation($c: String!) { confirmTwoFactorSetup(code: $c) }`, { c: codeAt(secret) })).confirmTwoFactorSetup;
    expect(codes).toHaveLength(8);
    return { email, secret, codes, client };
  }

  it("asks for a code after the password, and refuses a wrong, missing or reused one", async () => {
    const { email, secret, codes } = await turnOn("Guarded Gina");

    const device = app.client();
    const noCode = await device.gql(LOGIN, { i: { email, password: PASSWORD } });
    expect(noCode.errors?.[0]?.extensions?.code).toBe("TWO_FACTOR_REQUIRED");
    // The password alone must not leave anyone signed in.
    expect((await device.gql(`{ me { id } }`)).data).toMatchObject({ me: null });

    const wrong = await device.gql(LOGIN, { i: { email, password: PASSWORD, twoFactorCode: "123456" } });
    expect(wrong.errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED");
    expect((await device.gql(`{ me { id } }`)).data).toMatchObject({ me: null });

    // A code from the next 30-second window (allowed for clock drift) signs in.
    const ok = await device.gql<{ login: { viewer: { id: string } } }>(LOGIN, { i: { email, password: PASSWORD, twoFactorCode: codeAt(secret, Date.now() + STEP_SECONDS * 1000) } });
    expect(ok.errors).toBeUndefined();
    expect((await device.ok<{ me: { id: string } }>(`{ me { id } }`)).me.id).toBe(ok.data!.login.viewer.id);

    // The same code can't be used twice.
    const another = app.client();
    const reused = await another.gql(LOGIN, { i: { email, password: PASSWORD, twoFactorCode: codeAt(secret, Date.now() + STEP_SECONDS * 1000) } });
    expect(reused.errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED");

    // A recovery code works once.
    const third = app.client();
    expect((await third.gql(LOGIN, { i: { email, password: PASSWORD, twoFactorCode: codes[0] } })).errors).toBeUndefined();
    const fourth = app.client();
    expect((await fourth.gql(LOGIN, { i: { email, password: PASSWORD, twoFactorCode: codes[0] } })).errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED");
    expect((await third.ok<{ twoFactorStatus: { recoveryCodesLeft: number } }>(`{ twoFactorStatus { recoveryCodesLeft } }`)).twoFactorStatus.recoveryCodesLeft).toBe(7);
  });

  it("keeps the secret encrypted and out of reach of members", async () => {
    const { secret, client } = await turnOn("Private Pat");
    const stored = await app.db.asService((q) => q.query<{ secret_encrypted: string }>(`select secret_encrypted from public.user_two_factor`));
    expect(stored.some((r) => r.secret_encrypted.includes(secret))).toBe(false);
    // The member status never includes the secret, and starting again is refused while it is on.
    expect((await client.gql(`mutation { startTwoFactorSetup { secret } }`)).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });

  it("turns off only with a current code, after which the password alone signs in", async () => {
    const { email, secret, client } = await turnOn("Switchy Sam");
    const refused = await client.gql(`mutation { disableTwoFactor(code: "111111") }`);
    expect(refused.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    await client.ok(`mutation($c: String!) { disableTwoFactor(code: $c) }`, { c: codeAt(secret, Date.now() + STEP_SECONDS * 1000) });
    expect((await app.client().gql(LOGIN, { i: { email, password: PASSWORD } })).errors).toBeUndefined();
  });
});

describe("location and onboarding", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it("saves only an approximate spot, only when asked, and can forget it", async () => {
    const { client, id } = await registerAndOnboard(app, { name: "Near Nia" });
    expect((await client.ok<{ locationSharing: boolean }>(`{ locationSharing }`)).locationSharing).toBe(false);
    await client.ok(`mutation { setMyLocation(latitude: 6.524379, longitude: 3.379206) }`);
    const row = await app.db.asService((q) => q.one<{ approx_lat: string; approx_lng: string }>(`select approx_lat, approx_lng from public.profiles where user_id = $1`, [id]));
    expect(Number(row!.approx_lat)).toBe(6.52); // rounded to about a kilometre
    expect(Number(row!.approx_lng)).toBe(3.38);
    expect((await client.ok<{ locationSharing: boolean }>(`{ locationSharing }`)).locationSharing).toBe(true);
    expect((await client.gql(`mutation { setMyLocation(latitude: 120, longitude: 3) }`)).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    await client.ok(`mutation { clearMyLocation }`);
    expect((await client.ok<{ locationSharing: boolean }>(`{ locationSharing }`)).locationSharing).toBe(false);
    expect((await app.client().gql(`mutation { setMyLocation(latitude: 1, longitude: 1) }`)).errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED");
  });

  it("lets someone finish onboarding without answering any prompt, from any country", async () => {
    const client = app.client();
    await client.ok(REGISTER, { input: { email: uniqueEmail("abroad"), password: PASSWORD, displayName: "Abroad Ama", dateOfBirth: "1997-03-01", acceptTerms: true } });
    const interests = await client.ok<{ interests: { id: string; category: string }[] }>(`{ interests { id category } }`);
    const picks = interests.interests.filter((i, at, all) => all.slice(0, at).filter((x) => x.category === i.category).length < 2).slice(0, 4);
    const done = await client.ok<{ completeOnboarding: { onboardingCompleted: boolean } }>(ONBOARD, {
      input: {
        profile: { city: "Toronto", countryCode: "CA", gender: "WOMAN", datingEnabled: true, friendshipEnabled: true },
        intentions: ["SLOW_DATING"],
        energyLevels: [5],
        interestIds: picks.map((i) => i.id),
        prompts: [],
      },
    });
    expect(done.completeOnboarding.onboardingCompleted).toBe(true);
  });

  it("refuses to register without accepting the terms", async () => {
    const res = await app.client().gql(REGISTER, { input: { email: uniqueEmail("noterms"), password: PASSWORD, displayName: "No Terms", dateOfBirth: "1997-03-01", acceptTerms: false } });
    expect(res.errors?.length).toBeGreaterThan(0);
  });
});
