import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NIGERIAN_STATES, PROFILE_PROMPTS } from "@/lib/constants";
import { signupFormSchema } from "@/lib/validation";
import { createTestApp, registerAndOnboard, type TestApp } from "../helpers/app";

describe("profile options", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it("lists all 36 states and the federal capital", () => {
    expect(new Set(NIGERIAN_STATES).size).toBe(37);
  });

  it("asks for the password twice on sign-up", () => {
    const form = { email: "ada@example.com", password: "softlife-123", confirmPassword: "softlife-124", displayName: "Ada", dateOfBirth: "1998-05-12", acceptTerms: true as const };
    const mismatch = signupFormSchema.safeParse(form);
    expect(mismatch.error?.issues).toMatchObject([{ path: ["confirmPassword"], message: "The passwords don't match" }]);
    expect(signupFormSchema.safeParse({ ...form, confirmPassword: form.password }).success).toBe(true);
  });

  it("allows two interests per topic, two energy levels and every prompt", async () => {
    const { client } = await registerAndOnboard(app, { name: "Everything" });
    const catalogue = await client.ok<{ interests: { id: string; category: string }[] }>(`{ interests { id category } }`);
    const topics = Map.groupBy(catalogue.interests, (i) => i.category);
    expect(topics.size).toBe(10);
    const SET = `mutation($ids: [ID!]!) { setInterests(interestIds: $ids) { id } }`;
    const three = [...topics.values()].find((list) => list.length >= 3)!.slice(0, 3);
    expect((await client.gql(SET, { ids: three.map((i) => i.id) })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    const two = [...topics.values()].flatMap((list) => list.slice(0, 2));
    await client.ok(SET, { ids: two.map((i) => i.id) });
    const tooMuchEnergy = await client.gql(`mutation { setIntentions(intentions: [SERIOUS], energyLevels: [1, 2, 3]) { id } }`);
    expect(tooMuchEnergy.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    await client.ok(`mutation($p: [PromptInput!]!) { upsertPrompts(prompts: $p) { id } }`, {
      p: PROFILE_PROMPTS.map((p) => ({ key: p.key, answer: `My answer about ${p.key.replace(/_/g, " ")}.` })),
    });

    const me = await client.ok<{ me: { profile: { interests: unknown[]; prompts: unknown[] } } }>(`{ me { profile { interests { id } prompts { key } } } }`);
    expect(me.me.profile.interests).toHaveLength(two.length);
    expect(me.me.profile.prompts).toHaveLength(PROFILE_PROMPTS.length);
  });

  it("welcomes someone outside Nigeria and lets them find people", async () => {
    const local = await registerAndOnboard(app, { name: "Local" });
    const abroad = await registerAndOnboard(app, { name: "Abroad" });
    await abroad.client.ok(`mutation { updateProfile(input: { countryCode: "GH", city: "Accra" }) { id } }`);

    const found = await abroad.client.ok<{ discoverProfiles: { cards: { profile: { id: string } }[] } }>(
      `{ discoverProfiles(mode: DATING, limit: 20) { cards { profile { id } } } }`,
    );
    expect(found.discoverProfiles.cards.map((c) => c.profile.id)).toContain(local.id);

    const categoryId = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.activity_categories where slug = 'food'`)))!.id;
    const created = await abroad.client.ok<{ createActivity: { id: string } }>(`mutation($i: ActivityInput!) { createActivity(input: $i) { id } }`, {
      i: { categoryId, title: "Chop bar crawl", description: "Waakye first, opinions after.", startsAt: new Date(Date.now() + 86_400_000).toISOString(), areaLabel: "Osu", city: "Accra", maxParticipants: 4, intention: "FRIENDSHIP" },
    });
    const row = await app.db.asService((q) => q.one(`select country_code from public.activities where id = $1`, [created.createActivity.id]));
    expect(row).toEqual({ country_code: "GH" });
  });

  it("shows a birthday as day and month only when its owner turns it on, and never the year", async () => {
    const owner = await registerAndOnboard(app, { name: "Birthday Bea" }); // born 12 May 1998
    const viewer = await registerAndOnboard(app, { name: "Curious Cal" });
    const PROFILE = `query($id: ID!) { profile(id: $id) { birthday } }`;
    const seen = () => viewer.client.ok<{ profile: { birthday: string | null } }>(PROFILE, { id: owner.id });
    const mine = () => owner.client.ok<{ profile: { birthday: string | null } }>(PROFILE, { id: owner.id });
    expect((await seen()).profile.birthday).toBeNull(); // private until chosen
    expect((await mine()).profile.birthday).toBeNull(); // your own page shows what others see
    await owner.client.ok(`mutation($i: PrivacySettingsInput!) { updatePrivacySettings(input: $i) { showBirthday } }`, { i: { showBirthday: true } });
    expect((await seen()).profile.birthday).toBe("12 May");
    expect((await mine()).profile.birthday).toBe("12 May");
    expect(JSON.stringify(await seen())).not.toContain("1998");
    await owner.client.ok(`mutation($i: PrivacySettingsInput!) { updatePrivacySettings(input: $i) { showBirthday } }`, { i: { showBirthday: false } });
    expect((await seen()).profile.birthday).toBeNull();
  });
});
