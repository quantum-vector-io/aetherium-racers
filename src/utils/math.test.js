import { describe, it, expect } from "vitest";
import { calculateDriftGain } from "./math.js";

describe("calculateDriftGain", () => {
  it("returns positive value for positive duration and angle", () => {
    expect(calculateDriftGain(1.0, 15)).toBeGreaterThan(0);
  });

  it("scales with duration and angle", () => {
    const base = calculateDriftGain(1.0, 15);
    const larger = calculateDriftGain(3.5, 40);
    expect(larger).toBeGreaterThan(base);
  });

  it("returns zero when duration is zero", () => {
    expect(calculateDriftGain(0, 30)).toBe(0);
  });
});
