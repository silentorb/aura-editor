/** Process › Quantize: moves the target notes (selection, or all) toward a note-value grid. */

import { useEffect, useState } from "react";
import { Button, Checkbox, Group, Modal, Select, Slider, Stack, Text } from "@mantine/core";
import { SNAP_RESOLUTIONS, type SnapResolution } from "./notation";
import type { QuantizeOptions } from "./process";

type Props = {
  opened: boolean;
  /** Notes the command acts on. */
  targetCount: number;
  /** Whether those are the selection (otherwise every note). */
  fromSelection: boolean;
  /** Grid when the dialog opens (the current snap resolution). */
  defaultGrid: SnapResolution;
  onCancel: () => void;
  onApply: (options: QuantizeOptions) => void;
};

export function QuantizeDialog({
  opened,
  targetCount,
  fromSelection,
  defaultGrid,
  onCancel,
  onApply,
}: Props) {
  const [grid, setGrid] = useState<SnapResolution>(defaultGrid);
  const [strength, setStrength] = useState(100);
  const [ends, setEnds] = useState(false);

  // Each opening starts from the current snap resolution.
  useEffect(() => {
    if (opened) setGrid(defaultGrid);
  }, [defaultGrid, opened]);

  const noun = `${targetCount} note${targetCount === 1 ? "" : "s"}`;
  return (
    <Modal opened={opened} onClose={onCancel} title="Quantize" size="sm" centered>
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          {fromSelection ? `Selected: ${noun}` : `All ${noun} (nothing selected)`}
        </Text>
        <Select
          label="Grid"
          data={SNAP_RESOLUTIONS}
          value={grid}
          allowDeselect={false}
          onChange={(value) => {
            if (SNAP_RESOLUTIONS.includes(value as SnapResolution)) {
              setGrid(value as SnapResolution);
            }
          }}
        />
        <div>
          <Text size="sm" fw={500} mb={4}>
            Strength
          </Text>
          <Slider
            min={0}
            max={100}
            step={5}
            value={strength}
            onChange={setStrength}
            label={(value) => `${value}%`}
            marks={[{ value: 0 }, { value: 50 }, { value: 100 }]}
          />
        </div>
        <Checkbox
          label="Quantize note ends"
          description="Off keeps each note's duration"
          checked={ends}
          onChange={(event) => setEnds(event.currentTarget.checked)}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            disabled={targetCount === 0}
            onClick={() => onApply({ grid, strength: strength / 100, ends })}
          >
            Quantize
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
