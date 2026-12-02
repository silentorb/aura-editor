/**
 * Notation process operations (Process menu): edits applied to a set of notes at once.
 *
 * Every process acts on its targets: the selected notes, or every note when nothing is selected.
 */

import {
  snapResolutionBeats,
  type Notation,
  type NotationNote,
  type SnapResolution,
} from "./notation";

/**
 * Indices of the notes a process acts on: the selection (valid indices only, in order), or every
 * note when nothing is selected.
 */
export function processTargets(notation: Notation, selection: readonly number[]): number[] {
  const valid = [...new Set(selection)]
    .filter((i) => Number.isInteger(i) && i >= 0 && i < notation.events.length)
    .sort((a, b) => a - b);
  if (valid.length > 0) {
    return valid;
  }
  return notation.events.map((_, i) => i);
}

/**
 * Applies `process` to each target note (see {@link processTargets}). Other notes and their order
 * are untouched, so indices (and the selection) stay valid. Returns the same notation when no
 * note changed.
 */
export function applyProcess(
  notation: Notation,
  selection: readonly number[],
  process: (note: NotationNote) => NotationNote,
): Notation {
  const targets = new Set(processTargets(notation, selection));
  let changed = false;
  const events = notation.events.map((note, i) => {
    if (!targets.has(i)) {
      return note;
    }
    const next = process(note);
    if (!notesEqual(next, note)) {
      changed = true;
    }
    return next;
  });
  return changed ? { ...notation, events } : notation;
}

function notesEqual(a: NotationNote, b: NotationNote): boolean {
  return (
    a.semitone === b.semitone &&
    Math.abs(a.startBeats - b.startBeats) < 1e-9 &&
    Math.abs(a.durationBeats - b.durationBeats) < 1e-9 &&
    a.velocity === b.velocity
  );
}

export type QuantizeOptions = {
  /** Grid note value (`1/16` is a sixteenth note). */
  grid: SnapResolution;
  /** How far notes move toward the grid: 0 (not at all) to 1 (onto it). */
  strength: number;
  /** Also move note ends toward the grid (otherwise durations are kept). */
  ends: boolean;
};

function towardGrid(beats: number, step: number, strength: number): number {
  const target = Math.round(beats / step) * step;
  return beats + (target - beats) * strength;
}

/** Quantizes one note: its start (and optionally its end) moves toward the nearest grid line. */
export function quantizeNote(note: NotationNote, options: QuantizeOptions): NotationNote {
  const step = snapResolutionBeats(options.grid);
  const strength = Math.min(1, Math.max(0, options.strength));
  const startBeats = Math.max(0, towardGrid(note.startBeats, step, strength));
  let durationBeats = note.durationBeats;
  if (options.ends) {
    const end = towardGrid(note.startBeats + note.durationBeats, step, strength);
    // A note whose end lands on its start keeps one grid step.
    durationBeats = end - startBeats > 1e-9 ? end - startBeats : step;
  }
  return { ...note, startBeats, durationBeats };
}

/** Quantizes the process targets of `selection`. */
export function quantize(
  notation: Notation,
  selection: readonly number[],
  options: QuantizeOptions,
): Notation {
  return applyProcess(notation, selection, (note) => quantizeNote(note, options));
}
