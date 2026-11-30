import { describe, expect, test } from "bun:test";
import { notationFromUnknown } from "./notation";
import { midiFileFromUnknown, notationFromParts, partLabel, partRange } from "./midiImport";

const reply = {
  title: "song",
  tempoBpm: 96,
  timeSignature: { beatsPerBar: 3, beatUnit: 4 },
  parts: [
    {
      track: 1,
      name: "Lead",
      channel: 1,
      notes: [
        { semitone: 72, startBeats: 1, durationBeats: 0.5, velocity: 0.8 },
        { semitone: 60, startBeats: 0, durationBeats: 1, velocity: 1 },
      ],
    },
    {
      track: 2,
      name: null,
      channel: 10,
      notes: [{ semitone: 36, startBeats: 0, durationBeats: 0.25, velocity: 0.5 }],
    },
    { track: 3, name: "Empty", channel: 2, notes: [] },
    "junk",
  ],
  warnings: ["2 tempo changes dropped; using the first (96 BPM)", 7],
};

describe("MIDI import", () => {
  test("a midi_file_read reply is validated", () => {
    const file = midiFileFromUnknown(reply);
    expect(file.title).toBe("song");
    expect(file.tempoBpm).toBe(96);
    expect(file.timeSignature).toEqual({ beatsPerBar: 3, beatUnit: 4 });
    expect(file.parts.map(partLabel)).toEqual(["Lead", "Track 3"]);
    expect(file.warnings).toEqual(["2 tempo changes dropped; using the first (96 BPM)"]);
    expect(() => midiFileFromUnknown("nope")).toThrow();
  });

  test("missing tempo and meter fall back to 120 BPM in 4/4", () => {
    const file = midiFileFromUnknown({ parts: [] });
    expect(file.tempoBpm).toBe(120);
    expect(file.timeSignature).toEqual({ beatsPerBar: 4, beatUnit: 4 });
    expect(file.title).toBe("");
  });

  test("checked parts merge into one notation in the file's tempo and meter", () => {
    const file = midiFileFromUnknown(reply);
    const both = notationFromParts(file, new Set([0, 1]));
    expect(both.title).toBe("song");
    expect(both.tempoBpm).toBe(96);
    expect(both.timeSignature).toEqual({ beatsPerBar: 3, beatUnit: 4 });
    expect(both.events.map((n) => [n.startBeats, n.semitone])).toEqual([
      [0, 36],
      [0, 60],
      [1, 72],
    ]);
    expect(notationFromUnknown(both).events).toHaveLength(3);

    const leadOnly = notationFromParts(file, new Set([0]));
    expect(leadOnly.events.map((n) => n.semitone)).toEqual([60, 72]);
    expect(leadOnly.id).not.toBe(both.id);
  });

  test("a part's range spans its pitches", () => {
    const [lead, drums] = midiFileFromUnknown(reply).parts;
    expect(partRange(lead!)).toBe("C4–C5");
    expect(partRange(drums!)).toBe("C2");
  });
});
