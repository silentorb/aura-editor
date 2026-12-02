import { describe, expect, test } from "bun:test";
import { emptyNotation, notationNote, type Notation } from "./notation";
import { processTargets, quantize, quantizeNote } from "./process";

function withNotes(...notes: [number, number, number][]): Notation {
  return {
    ...emptyNotation("t"),
    events: notes.map(([semitone, start, duration]) => notationNote(semitone, start, duration)),
  };
}

const full = { grid: "1/16", strength: 1, ends: false } as const;

describe("processTargets", () => {
  const notation = withNotes([60, 0, 1], [62, 1, 1], [64, 2, 1]);

  test("the selection, when there is one", () => {
    expect(processTargets(notation, [2, 0, 2])).toEqual([0, 2]);
  });

  test("every note when nothing (valid) is selected", () => {
    expect(processTargets(notation, [])).toEqual([0, 1, 2]);
    expect(processTargets(notation, [7])).toEqual([0, 1, 2]);
  });
});

describe("quantizeNote", () => {
  test("moves the start onto the nearest grid line and keeps the duration", () => {
    const note = quantizeNote(notationNote(60, 1.3, 0.4), full);
    expect(note.startBeats).toBe(1.25);
    expect(note.durationBeats).toBe(0.4);
  });

  test("strength moves part of the way", () => {
    const note = quantizeNote(notationNote(60, 1.2, 0.5), { ...full, strength: 0.5 });
    expect(note.startBeats).toBeCloseTo(1.225);
  });

  test("ends quantize the end, keeping at least one grid step", () => {
    const note = quantizeNote(notationNote(60, 0.9, 0.35), { ...full, grid: "1/4", ends: true });
    expect(note.startBeats).toBe(1);
    expect(note.durationBeats).toBe(1);
    const stretched = quantizeNote(notationNote(60, 0.1, 1.8), { ...full, grid: "1/4", ends: true });
    expect(stretched.startBeats).toBe(0);
    expect(stretched.durationBeats).toBe(2);
  });
});

describe("quantize", () => {
  const notation = withNotes([60, 0.1, 0.5], [62, 1.1, 0.5]);

  test("only the selection when there is one", () => {
    const next = quantize(notation, [1], { ...full, grid: "1/4" });
    expect(next.events[0]?.startBeats).toBe(0.1);
    expect(next.events[1]?.startBeats).toBe(1);
  });

  test("all notes without a selection", () => {
    const next = quantize(notation, [], { ...full, grid: "1/4" });
    expect(next.events.map((n) => n.startBeats)).toEqual([0, 1]);
  });

  test("returns the same notation when nothing moves", () => {
    const onGrid = withNotes([60, 1, 0.5]);
    expect(quantize(onGrid, [], full)).toBe(onGrid);
  });
});
