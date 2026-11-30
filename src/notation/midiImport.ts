/**
 * Importing a MIDI file as a new notation.
 *
 * The editor never reads MIDI bytes: the playback service reads the file (`midi_file_read`) and
 * answers with its parts, one per track and channel, already as notation notes. The import dialog
 * lets the user pick parts; the checked ones merge into one notation.
 */

import { emptyNotation, semitoneLabel, type Notation, type NotationNote, type NotationTimeSignature } from "./notation";
import { notesFromUnknown } from "./recording";

/** The MIDI channel General MIDI uses for drums. */
export const DRUM_CHANNEL = 10;

/** One track's notes on one channel. */
export type MidiPart = {
  track: number;
  name: string | null;
  /** 1–16. */
  channel: number;
  notes: NotationNote[];
};

/** A `midi_file_read` reply. */
export type MidiFile = {
  title: string;
  tempoBpm: number;
  timeSignature: NotationTimeSignature;
  parts: MidiPart[];
  warnings: string[];
};

function positive(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** A `midi_file_read` reply, validated (defaults for what's missing; unusable parts dropped). */
export function midiFileFromUnknown(value: unknown): MidiFile {
  if (!value || typeof value !== "object") {
    throw new Error("the MIDI file reply is not an object");
  }
  const v = value as Record<string, unknown>;
  const ts = (v.timeSignature ?? {}) as Record<string, unknown>;
  const parts = (Array.isArray(v.parts) ? v.parts : []).flatMap((item): MidiPart[] => {
    if (!item || typeof item !== "object") return [];
    const p = item as Record<string, unknown>;
    const notes = notesFromUnknown(p.notes);
    if (notes.length === 0) return [];
    return [
      {
        track: typeof p.track === "number" ? p.track : 0,
        name: typeof p.name === "string" && p.name.length > 0 ? p.name : null,
        channel: typeof p.channel === "number" ? p.channel : 1,
        notes,
      },
    ];
  });
  return {
    title: typeof v.title === "string" ? v.title : "",
    tempoBpm: positive(v.tempoBpm, 120),
    timeSignature: {
      beatsPerBar: positive(ts.beatsPerBar, 4),
      beatUnit: positive(ts.beatUnit, 4),
    },
    parts,
    warnings: Array.isArray(v.warnings) ? v.warnings.filter((w) => typeof w === "string") : [],
  };
}

/** Label of a part in the dialog: its track name, or the track number. */
export function partLabel(part: MidiPart): string {
  return part.name ?? `Track ${part.track + 1}`;
}

/** Lowest–highest pitch of a part (`C2–G5`). */
export function partRange(part: MidiPart): string {
  const pitches = part.notes.map((n) => n.semitone);
  const low = semitoneLabel(Math.min(...pitches));
  const high = semitoneLabel(Math.max(...pitches));
  return low === high ? low : `${low}–${high}`;
}

/** A new notation from the checked parts (by index), in the file's tempo and meter. */
export function notationFromParts(file: MidiFile, checked: ReadonlySet<number>): Notation {
  const events = file.parts
    .filter((_, i) => checked.has(i))
    .flatMap((p) => p.notes)
    .sort((a, b) => a.startBeats - b.startBeats || a.semitone - b.semitone);
  const notation: Notation = {
    ...emptyNotation(),
    tempoBpm: file.tempoBpm,
    timeSignature: { ...file.timeSignature },
    events,
  };
  if (file.title) {
    notation.title = file.title;
  }
  return notation;
}
