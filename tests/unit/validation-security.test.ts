import { buildSchema, parse, validate, type ValidationRule } from "graphql";
import { describe, expect, it } from "vitest";
import { screenText } from "@/server/domain/moderation";
import { complexityLimitRule, depthLimitRule, maxAliasesRule, noIntrospectionRule } from "@/server/graphql/security";
import { hit } from "@/server/graphql/rateLimit";
import { activityInputSchema, ageFromDob, normalisePhone, passwordSchema, registerSchema } from "@/lib/validation";

describe("input validation", () => {
  const valid = { email: "Ada@Example.com", password: "softlife-123", displayName: "Ada", dateOfBirth: "1998-05-12", acceptTerms: true as const };

  it("accepts a valid registration and normalises the email", () => {
    const r = registerSchema.parse(valid);
    expect(r.email).toBe("ada@example.com");
  });

  it("rejects anyone under 18", () => {
    const now = new Date();
    const seventeen = `${now.getUTCFullYear() - 17}-01-01`;
    const r = registerSchema.safeParse({ ...valid, dateOfBirth: seventeen });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toMatch(/18/);
  });

  it("computes age correctly around birthdays", () => {
    expect(ageFromDob("2000-11-24", new Date("2026-11-23T12:00:00Z"))).toBe(25);
    expect(ageFromDob("2000-11-23", new Date("2026-11-23T12:00:00Z"))).toBe(26);
  });

  it("requires terms acceptance and a strong-enough password", () => {
    expect(registerSchema.safeParse({ ...valid, acceptTerms: false }).success).toBe(false);
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletterslong").success).toBe(false);
    expect(passwordSchema.safeParse("letters-and-123").success).toBe(true);
  });

  it("rejects display names with markup", () => {
    expect(registerSchema.safeParse({ ...valid, displayName: "<script>" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, displayName: "Ọlá Adébáyọ̀" }).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, displayName: "Ada 💖" }).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, displayName: "Tunde 👨🏽‍🍳" }).success).toBe(true);
  });

  it("normalises Nigerian and international phone numbers", () => {
    expect(normalisePhone("0803 123 4567")).toBe("+2348031234567");
    expect(normalisePhone("8031234567")).toBe("+2348031234567");
    expect(normalisePhone("+44 7700 900123")).toBe("+447700900123");
    expect(normalisePhone("12")).toBeNull();
  });

  it("refuses exact street addresses for activities", () => {
    const base = {
      categoryId: "11111111-1111-4111-8111-111111111111",
      title: "Board games",
      description: "Bring your favourite game!",
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      city: "Lagos",
      maxParticipants: 6,
      intention: "FRIENDSHIP" as const,
    };
    expect(activityInputSchema.safeParse({ ...base, areaLabel: "Lekki Phase 1" }).success).toBe(true);
    expect(activityInputSchema.safeParse({ ...base, areaLabel: "12 Admiralty Road" }).success).toBe(false);
    expect(activityInputSchema.safeParse({ ...base, areaLabel: "Yaba", startsAt: new Date(Date.now() - 1000).toISOString() }).success).toBe(false);
  });
});

describe("content screening", () => {
  it("flags common scam patterns but delivers ordinary chat", () => {
    expect(screenText("Hey! Want to grab suya on Saturday?").verdict).toBe("ALLOW");
    expect(screenText("Please send money for my transport, I'll refund").verdict).toBe("FLAG");
    expect(screenText("Invest in bitcoin with me").reasons).toContain("crypto_or_investment");
  });
  it("blocks spam floods", () => {
    expect(screenText("www.a.com www.b.com www.c.com www.d.com").verdict).toBe("BLOCK");
    expect(screenText("heyyyyyyyyyyyyyyyyyyyyyyy").verdict).toBe("BLOCK");
  });
});

describe("GraphQL query protection", () => {
  const schema = buildSchema(`
    type Query { me: User, users(first: Int): [User!]! }
    type User { id: ID!, friends(first: Int): [User!]! }
  `);
  const errors = (q: string, rule: ValidationRule) => validate(schema, parse(q), [rule]).map((e) => e.message);

  it("rejects queries deeper than the limit, including through fragments", () => {
    expect(errors("{ me { friends { friends { id } } } }", depthLimitRule(5))).toEqual([]);
    expect(errors("{ me { friends { friends { friends { friends { friends { id } } } } } } }", depthLimitRule(5))[0]).toMatch(/depth/);
    const viaFragment = "fragment F on User { friends { friends { friends { friends { id } } } } } { me { ...F } }";
    expect(errors(viaFragment, depthLimitRule(4))[0]).toMatch(/depth/);
  });

  it("rejects queries whose estimated cost is too high", () => {
    expect(errors("{ users(first: 10) { id } }", complexityLimitRule(100))).toEqual([]);
    expect(errors("{ users(first: 100) { friends(first: 100) { id } } }", complexityLimitRule(1000))[0]).toMatch(/cost/);
  });

  it("limits alias-based batching", () => {
    const many = `{ ${Array.from({ length: 40 }, (_, i) => `a${i}: me { id }`).join(" ")} }`;
    expect(errors(many, maxAliasesRule(30))[0]).toMatch(/aliases/);
  });

  it("can disable introspection", () => {
    expect(errors("{ __schema { types { name } } }", noIntrospectionRule())[0]).toMatch(/Introspection/);
  });
});

describe("rate limiter", () => {
  it("allows up to the limit within a window, then blocks until reset", () => {
    const key = `test:${Math.random()}`;
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) expect(hit(key, 3, 1000, t0).allowed).toBe(true);
    expect(hit(key, 3, 1000, t0 + 10).allowed).toBe(false);
    expect(hit(key, 3, 1000, t0 + 1001).allowed).toBe(true);
  });
});
