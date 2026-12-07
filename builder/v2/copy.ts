/** The words of the builder, which the corner sets: what the keys do, and what to do next at each stage. */

export const KEYS = [
  ["Drag", "Turn"],
  ["Shift + drag", "Move"],
  ["Option + drag", "Duplicate"],
  ["Click", "Select"],
  ["Drag the page", "Select several"],
  ["⌘ + click", "Select more"],
  ["M", "Merge"],
  ["⌘ Z", "Undo"],
  ["Double-click", "Set back"],
  ["Delete", "Remove"],
];

export const STAGES = [
  "Take a dot from the dock, or pull this one apart.",
  "Keep pulling.",
  "A symbol. Either dot sizes and turns it. Pull the third toward you or away.",
  "A block. Drag it to turn it, then give it effects, or weight.",
  "A block. Still yours to change, from any side.",
  "It has weight now. Throw it. Take the weight off to shape it again.",
  "Several picked. Drag one to move them all, or merge them into one figure.",
  "Picked. The knob on its edge sets how far apart the ones in its row are.",
  "It is awake. Catch it if you can. Animate again puts it back to sleep.",
];
