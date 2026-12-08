import { describe, expect, it } from "vitest";
import { sized } from "@/lib/media";
import { MEDIA_WIDTHS } from "@/server/services/storage";

describe("right-sized pictures", () => {
  it("asks our own media for about twice the shown width, within limits", () => {
    expect(sized("/api/media/u/1.jpg?t=abc", 44)).toBe("/api/media/u/1.jpg?t=abc&w=96");
    expect(sized("/api/media/u/1.jpg?t=abc", 320)).toBe("/api/media/u/1.jpg?t=abc&w=640");
    expect(sized("/api/media/u/1.jpg?t=abc", 4000)).toBe("/api/media/u/1.jpg?t=abc&w=1920");
  });

  it("leaves other links alone", () => {
    expect(sized("https://img.evbuc.com/flyer.jpg", 400)).toBe("https://img.evbuc.com/flyer.jpg");
    expect(sized(null, 400)).toBeUndefined();
  });

  it("only uses a few standard widths, so copies are shared and cached", () => {
    expect([...MEDIA_WIDTHS]).toEqual([96, 160, 320, 480, 640, 960, 1280, 1920]);
  });
});
