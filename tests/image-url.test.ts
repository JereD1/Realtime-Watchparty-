import { describe, expect, it } from "vitest";
import { sized, wide } from "@/lib/image-url";

const LOGO = "https://res.cloudinary.com/x/image/upload/v1/Team_logo.png";

describe("pictures the size they're shown", () => {
  it("asks for twice the width, rounded up to a step", () => {
    expect(sized(LOGO, 28)).toBe("https://res.cloudinary.com/x/image/upload/f_auto,q_auto,c_limit,w_64/v1/Team_logo.png");
    expect(sized(LOGO, 40)).toContain("w_128/");
    expect(sized(LOGO, 5000)).toContain("w_1920/");
  });
  it("leaves pictures that already have a size, and other sites' pictures, alone", () => {
    const done = "https://res.cloudinary.com/x/image/upload/w_200,c_fill/v1/a.png";
    expect(sized(done, 28)).toBe(done);
    expect(sized("https://elsewhere.test/a.png", 28)).toBe("https://elsewhere.test/a.png");
    expect(wide("https://elsewhere.test/a.png", "100vw")).toEqual({ src: "https://elsewhere.test/a.png" });
  });
  it("offers wide pictures in several widths", () => {
    expect(wide(LOGO, "100vw").srcSet?.split(", ").map((x) => x.split(" ")[1])).toEqual(["640w", "960w", "1280w", "1920w"]);
  });
});
