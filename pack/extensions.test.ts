/**
 * The Aura pack configuration wires engine extensions (catalogs, playback) and Aura Editor's UI
 * library together. These checks keep its references consistent with each other and with the
 * ids the engine extensions and the editor implementations use.
 */

import { describe, expect, test } from "bun:test";
import { implementations } from "../src/index";
import {
  CMD_PLAY_TOGGLE,
  CMD_PROCESS_QUANTIZE,
  CMD_RECORD_TOGGLE,
} from "../src/notation/notationEditor";
import { IMP_GRAPH_NODE_TYPE } from "../src/notation/preview";

type Component = {
  id: string;
  extensionId: string;
  kind: string;
  implementationId?: string;
  enabled?: boolean;
  label?: string;
  params?: Record<string, unknown>;
};

type Pack = {
  version: number;
  extensions: Array<{ id: string; libraryPath?: string; uiLibraryPath?: string }>;
  components: Component[];
};

const pack = (await Bun.file(new URL("./extensions.json", import.meta.url)).json()) as Pack;
const of = (kind: string) => pack.components.filter((c) => c.kind === kind);
const services = new Map(of("service").map((c) => [c.id, c.implementationId]));

/** Engine-side ids (aura_imp_lab_playback). */
const PLAYBACK_SERVICE = "playback";
const MIDI_SETTINGS = ["aura.midi.input", "aura.midi.channels"];
const MIDI_STATUS_TOPIC = "aura.midi.status";
/** Each plugin node type and the topic listing its format's plugins. */
const PLUGIN_TOPICS = [
  ["clap_instrument", "aura.plugins.clap.instruments"],
  ["clap_effect", "aura.plugins.clap.effects"],
  ["vst3_instrument", "aura.plugins.vst3.instruments"],
  ["vst3_effect", "aura.plugins.vst3.effects"],
];
const PLUGIN_EDITS_TOPIC = "aura.plugins.edits";
const OPEN_GUI = "plugin.open_gui";
const NOTATION_NODE_TYPE = "01M80M9N0TAT00000000000001";
const PREVIEW_RELATIONSHIP_TYPE = "01M80M9PREV000000000000001";

describe("Aura pack extensions.json", () => {
  test("every component belongs to a declared extension and ids are unique", () => {
    expect(pack.version).toBe(1);
    const extensions = new Set(pack.extensions.map((e) => e.id));
    for (const c of pack.components) {
      expect(extensions.has(c.extensionId)).toBe(true);
    }
    const ids = pack.components.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("service references resolve to the playback service", () => {
    expect([...services.values()]).toContain(PLAYBACK_SERVICE);
    const referencing = pack.components.filter(
      (c) => c.kind !== "service" && typeof c.params?.serviceId === "string",
    );
    expect(referencing.length).toBeGreaterThan(0);
    for (const c of referencing) {
      expect(services.get(c.params!.serviceId as string)).toBe(PLAYBACK_SERVICE);
    }
  });

  test("MIDI settings sit on the MIDI page, with a status item", () => {
    expect(of("setting").map((s) => s.id)).toEqual(MIDI_SETTINGS);
    const items = of("settings-category-item").map((i) => [i.params?.settingId, i.params?.categoryId]);
    expect(items).toEqual(MIDI_SETTINGS.map((s) => [s, "aura.midi"]));
    expect(of("settings-category").map((c) => c.id)).toEqual(["aura.midi"]);
    expect(of("status-item").map((s) => s.params?.topic)).toEqual([MIDI_STATUS_TOPIC]);
  });

  test("every plugin node type gets its format's choices and a GUI action", () => {
    expect(of("node-literal-options").map((o) => [o.params?.nodeType, o.params?.optionsTopic])).toEqual(
      PLUGIN_TOPICS,
    );
    const actions = of("node-action");
    expect(actions.map((a) => a.params?.nodeType)).toEqual(PLUGIN_TOPICS.map(([nodeType]) => nodeType));
    for (const a of actions) {
      expect(a.params?.action).toBe(OPEN_GUI);
      expect(a.params?.editsTopic).toBe(PLUGIN_EDITS_TOPIC);
    }
  });

  test("the notation editor is wired to the Notations node type and its UI library", () => {
    const editors = of("node-type-editor");
    expect(editors).toHaveLength(1);
    const editor = editors[0]!;
    expect(editor.params?.nodeTypeId).toBe(NOTATION_NODE_TYPE);
    expect(editor.params?.column).toBe("notation");
    expect(editor.params?.documentType).toBe("notation");
    expect(implementations[editor.implementationId!]?.kind).toBe("node-type-editor");
    const library = pack.extensions.find((e) => e.id === editor.extensionId);
    expect(library?.uiLibraryPath).toBe("extensions/aura_editor.js");
  });

  test("notations take Imp graphs as previews through the pack's relationship type", () => {
    const types = of("relationship-type");
    expect(types.map((t) => t.id)).toEqual(["aura.notation-preview"]);
    const preview = types[0]!;
    expect(preview.params?.relationshipTypeId).toBe(PREVIEW_RELATIONSHIP_TYPE);
    expect(preview.params?.perspectives).toEqual(["Preview with", "Previews"]);
    expect(preview.params?.endpoints).toEqual({
      "0": { typeId: NOTATION_NODE_TYPE },
      "1": { typeId: IMP_GRAPH_NODE_TYPE },
    });
    const editor = of("node-type-editor")[0]!;
    expect(editor.params?.previewRelationshipTypeId).toBe(PREVIEW_RELATIONSHIP_TYPE);
  });

  test("MIDI files import as notations through the editor's importer", () => {
    const importers = of("record-importer");
    expect(importers.map((i) => i.id)).toEqual(["aura.midi-import"]);
    const importer = importers[0]!;
    expect(implementations[importer.implementationId!]?.kind).toBe("record-importer");
    const editor = pack.components.find((c) => c.id === importer.params?.editor);
    expect(editor?.kind).toBe("node-type-editor");
    expect(editor?.params?.nodeTypeId).toBe(NOTATION_NODE_TYPE);
    expect(services.get(importer.params?.serviceId as string)).toBe(PLAYBACK_SERVICE);
    expect(importer.params?.filters).toEqual([{ name: "MIDI file", extensions: ["mid", "midi"] }]);
  });

  test("notation commands sit in the notation view's menu bar, not the native menu", () => {
    const editorIds = new Set(of("node-type-editor").map((e) => e.id));
    const viewItems = of("menu-item").filter((m) => m.params?.view !== undefined);
    expect(viewItems.map((m) => [m.implementationId, m.params?.menu])).toEqual([
      [CMD_PROCESS_QUANTIZE, "Process"],
    ]);
    for (const item of viewItems) {
      expect(editorIds.has(item.params!.view as string)).toBe(true);
    }
    for (const item of of("menu-item")) {
      if (item.implementationId!.startsWith("notation.")) {
        expect(item.params?.view).toBe("aura.notation-editor");
      }
    }
  });

  test("bindings name commands the pack or the editor handles", () => {
    const commands = new Set(of("command").map((c) => c.implementationId));
    const bound = of("binding").map((b) => b.params?.command as string);
    expect(bound).toContain(CMD_PLAY_TOGGLE);
    expect(bound).toContain(CMD_RECORD_TOGGLE);
    for (const command of bound) {
      expect(commands.has(command) || command.startsWith("notation.")).toBe(true);
    }
  });
});
