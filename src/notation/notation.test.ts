import { describe, expect, test } from "bun:test";
import { snapBeats, snapResolutionBeats } from "./notation";

describe("snapResolutionBeats", () => {
  test("resolutions are note values in quarter-note beats", () => {
    expect(snapResolutionBeats("1/4")).toBe(1);
    expect(snapResolutionBeats("1/8")).toBe(0.5);
    expect(snapResolutionBeats("1/16")).toBe(0.25);
    expect(snapResolutionBeats("1/32")).toBe(0.125);
  });

  test("a sixteenth-note snap lands on sixteenth notes", () => {
    expect(snapBeats(1.3, snapResolutionBeats("1/16"), true)).toBe(1.25);
  });
});
