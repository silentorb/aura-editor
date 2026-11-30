/**
 * The `midi-import` record importer: Imp Lab picks a `.mid` file, this dialog asks the playback
 * service (`serviceId`) to read it, lists its parts, and imports the checked ones as one new
 * notation.
 */

import { useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Checkbox, Group, Loader, Stack, Table, Text } from "@mantine/core";
import type { ImportDialogProps, RecordImporterImplementation } from "imp-lab-ui";
import type { Notation } from "./notation";
import {
  DRUM_CHANNEL,
  midiFileFromUnknown,
  notationFromParts,
  partLabel,
  partRange,
  type MidiFile,
} from "./midiImport";

type Load = { state: "loading" } | { state: "ready"; file: MidiFile } | { state: "error"; message: string };

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function MidiImportDialog({ file, host, onDone }: ImportDialogProps<Notation>) {
  const serviceId = typeof host.params.serviceId === "string" ? host.params.serviceId : null;
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());

  useEffect(() => {
    let cancelled = false;
    if (!serviceId) {
      setLoad({ state: "error", message: "No playback service is configured to read MIDI files." });
      return;
    }
    host
      .requestService(serviceId, { type: "midi_file_read", path: file.path })
      .then((reply) => {
        if (cancelled) return;
        const midi = midiFileFromUnknown(reply);
        setLoad({ state: "ready", file: midi });
        setChecked(new Set(midi.parts.map((_, i) => i)));
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoad({ state: "error", message: errorText(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [file.path, host, serviceId]);

  const noteCount = useMemo(
    () =>
      load.state === "ready"
        ? load.file.parts.reduce((sum, p, i) => sum + (checked.has(i) ? p.notes.length : 0), 0)
        : 0,
    [checked, load],
  );

  const toggle = (index: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const cancel = (
    <Button variant="default" onClick={() => onDone(null)}>
      Cancel
    </Button>
  );

  if (load.state === "loading") {
    return (
      <Group gap="sm">
        <Loader size="sm" />
        <Text size="sm">Reading {file.name}…</Text>
      </Group>
    );
  }
  if (load.state === "error") {
    return (
      <Stack gap="sm">
        <Alert color="red" title="Could not read the MIDI file">
          {load.message}
        </Alert>
        <Group justify="flex-end">{cancel}</Group>
      </Stack>
    );
  }

  const midi = load.file;
  return (
    <Stack gap="sm">
      <Text size="sm">
        {midi.tempoBpm} BPM · {midi.timeSignature.beatsPerBar}/{midi.timeSignature.beatUnit}
      </Text>
      {midi.warnings.map((warning) => (
        <Alert key={warning} color="yellow" p="xs">
          {warning}
        </Alert>
      ))}
      {midi.parts.length === 0 ? (
        <Text size="sm" c="dimmed">
          This file has no notes.
        </Text>
      ) : (
        <Table striped withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th />
              <Table.Th>Part</Table.Th>
              <Table.Th>Channel</Table.Th>
              <Table.Th>Notes</Table.Th>
              <Table.Th>Range</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {midi.parts.map((part, i) => (
              <Table.Tr key={`${part.track}:${part.channel}`}>
                <Table.Td>
                  <Checkbox
                    checked={checked.has(i)}
                    onChange={() => toggle(i)}
                    aria-label={`Import ${partLabel(part)}`}
                  />
                </Table.Td>
                <Table.Td>{partLabel(part)}</Table.Td>
                <Table.Td>
                  <Group gap={6}>
                    {part.channel}
                    {part.channel === DRUM_CHANNEL && (
                      <Badge size="xs" variant="light">
                        drums
                      </Badge>
                    )}
                  </Group>
                </Table.Td>
                <Table.Td>{part.notes.length}</Table.Td>
                <Table.Td>{partRange(part)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
      <Group justify="flex-end">
        {cancel}
        <Button
          disabled={noteCount === 0}
          onClick={() => {
            const value = notationFromParts(midi, checked);
            onDone({ value, title: midi.title || file.name });
          }}
        >
          Import {noteCount} note{noteCount === 1 ? "" : "s"}
        </Button>
      </Group>
    </Stack>
  );
}

export const midiImport: RecordImporterImplementation<Notation> = {
  kind: "record-importer",
  Dialog: MidiImportDialog,
};
