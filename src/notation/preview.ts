/**
 * Preview graphs: Imp graph records related to a notation ("Preview with") that voice its note
 * audition, MIDI monitoring and recording's backing in place of the default instrument.
 *
 * The choice is kept per notation record (Lab's per-record user state). A choice that is no
 * longer related falls back to the default.
 */

import type { RelatedRecord } from "imp-lab-ui";

/** Lab's built-in Imp graph node type (type table id). */
export const IMP_GRAPH_NODE_TYPE = "01M80M9GRAPH00000000000001";

/** Dropdown value of the default instrument. */
export const DEFAULT_PREVIEW = "";

export type PreviewOption = { value: string; label: string };

/** Per-record state: the chosen preview graph's record id, `null` for the default. */
export type PreviewPrefs = { graphId: string | null };

/** The projection the notation sees its previews through (it is endpoint 0, "Preview with"). */
export function previewProjection(relationshipTypeId: unknown): string | null {
  return typeof relationshipTypeId === "string" && relationshipTypeId !== ""
    ? `${relationshipTypeId}:0`
    : null;
}

/** Related records that are Imp graphs, sorted by title. */
export function previewGraphs(related: readonly RelatedRecord[]): RelatedRecord[] {
  return related
    .filter((r) => r.nodeType === IMP_GRAPH_NODE_TYPE)
    .slice()
    .sort((a, b) => a.title.localeCompare(b.title) || a.nodeId.localeCompare(b.nodeId));
}

/** `(Default)`, then each preview graph by title. */
export function previewOptions(graphs: readonly RelatedRecord[]): PreviewOption[] {
  return [
    { value: DEFAULT_PREVIEW, label: "(Default)" },
    ...graphs.map((g) => ({ value: g.nodeId, label: g.title || g.nodeId })),
  ];
}

/** The stored choice, read defensively. */
export function previewPrefsFromUnknown(value: unknown): PreviewPrefs {
  const graphId =
    value && typeof value === "object" && typeof (value as { graphId?: unknown }).graphId === "string"
      ? (value as { graphId: string }).graphId
      : null;
  return { graphId: graphId || null };
}

/** The graph in effect: the chosen one while it is still a preview, else the default (`null`). */
export function effectivePreview(
  chosen: string | null,
  graphs: readonly RelatedRecord[],
): string | null {
  return chosen != null && graphs.some((g) => g.nodeId === chosen) ? chosen : null;
}

/** The `preview_set` service request for `graphId` (`null` restores the default). */
export function previewRequest(project: string | null, graphId: string | null) {
  return { type: "preview_set", project: graphId == null ? null : project, graphId };
}
