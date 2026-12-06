import { describe, expect, test } from "bun:test";
import type { RelatedRecord } from "imp-lab-ui";
import {
  DEFAULT_PREVIEW,
  effectivePreview,
  IMP_GRAPH_NODE_TYPE,
  previewGraphs,
  previewOptions,
  previewPrefsFromUnknown,
  previewProjection,
  previewRequest,
} from "./preview";

const graph = (nodeId: string, title: string): RelatedRecord => ({
  nodeId,
  title,
  nodeType: IMP_GRAPH_NODE_TYPE,
});

describe("preview graphs", () => {
  test("the notation sees its previews from endpoint 0", () => {
    expect(previewProjection("01M80M9PREV000000000000001")).toBe("01M80M9PREV000000000000001:0");
    expect(previewProjection(undefined)).toBeNull();
    expect(previewProjection("")).toBeNull();
  });

  test("only Imp graphs are offered, by title, after (Default)", () => {
    const related: RelatedRecord[] = [
      graph("B", "Strings"),
      { nodeId: "N", title: "Another notation", nodeType: "01M80M9N0TAT00000000000001" },
      { nodeId: "X", title: "Untyped", nodeType: null },
      graph("A", "Bass"),
    ];
    const graphs = previewGraphs(related);
    expect(graphs.map((g) => g.nodeId)).toEqual(["A", "B"]);
    expect(previewOptions(graphs)).toEqual([
      { value: DEFAULT_PREVIEW, label: "(Default)" },
      { value: "A", label: "Bass" },
      { value: "B", label: "Strings" },
    ]);
  });

  test("a choice that is no longer related falls back to the default", () => {
    const graphs = [graph("A", "Bass")];
    expect(effectivePreview("A", graphs)).toBe("A");
    expect(effectivePreview("gone", graphs)).toBeNull();
    expect(effectivePreview(null, graphs)).toBeNull();
  });

  test("stored prefs are read defensively", () => {
    expect(previewPrefsFromUnknown({ graphId: "A" })).toEqual({ graphId: "A" });
    expect(previewPrefsFromUnknown({ graphId: "" })).toEqual({ graphId: null });
    expect(previewPrefsFromUnknown(null)).toEqual({ graphId: null });
    expect(previewPrefsFromUnknown({ graphId: 3 })).toEqual({ graphId: null });
  });

  test("the service request carries the project only with a graph", () => {
    expect(previewRequest("/p/imp-project.json", "A")).toEqual({
      type: "preview_set",
      project: "/p/imp-project.json",
      graphId: "A",
    });
    expect(previewRequest("/p/imp-project.json", null)).toEqual({
      type: "preview_set",
      project: null,
      graphId: null,
    });
  });
});
