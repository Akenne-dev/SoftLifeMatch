import { describe, expect, it } from "vitest";
import { goldenStatus, lagosDay, owambeStatus, owambeWeek } from "@/server/domain/events";

describe("Owambe Hour and Golden Hour (Nigerian time)", () => {
  it("is live on Saturday 8pm to 9pm in Lagos", () => {
    // Saturday 5 December 2026, 20:30 WAT = 19:30 UTC.
    const live = owambeStatus(new Date("2026-12-05T19:30:00Z"));
    expect(live.live).toBe(true);
    expect(live.endsAt.toISOString()).toBe("2026-12-05T20:00:00.000Z");
    expect(owambeStatus(new Date("2026-12-05T18:59:00Z")).live).toBe(false); // 19:59 WAT
    expect(owambeStatus(new Date("2026-12-05T20:00:00Z")).live).toBe(false); // 21:00 WAT
  });

  it("counts down to the next Saturday, and the whole week shares one bonus label", () => {
    const wed = owambeStatus(new Date("2026-12-02T10:00:00Z"));
    expect(wed.live).toBe(false);
    expect(wed.startsAt.toISOString()).toBe("2026-12-05T19:00:00.000Z");
    const after = owambeStatus(new Date("2026-12-05T21:00:00Z"));
    expect(after.startsAt.toISOString()).toBe("2026-12-12T19:00:00.000Z");
    expect(owambeWeek(new Date("2026-12-05T19:30:00Z"))).toBe("2026-12-05");
  });

  it("reveals the golden match at 7pm Lagos time and closes at midnight", () => {
    const before = goldenStatus(new Date("2026-12-03T17:00:00Z")); // 18:00 WAT
    expect(before.revealed).toBe(false);
    expect(before.revealAt.toISOString()).toBe("2026-12-03T18:00:00.000Z");
    const during = goldenStatus(new Date("2026-12-03T19:00:00Z")); // 20:00 WAT
    expect(during.revealed).toBe(true);
    expect(during.closesAt.toISOString()).toBe("2026-12-03T23:00:00.000Z");
    expect(lagosDay(new Date("2026-12-03T23:30:00Z"))).toBe("2026-12-04"); // already tomorrow in Lagos
  });
});
