/**
 * Drawings on the board for planning ahead: arrows ("e2e4") and marked squares ("e4"). They are
 * private to this browser and never sent anywhere.
 */
export type Drawing = string;

/** Drawing the same thing again removes it. */
export function toggleDrawing(drawings: readonly Drawing[], from: string, to: string): Drawing[] {
  const d = from === to ? from : from + to;
  return drawings.includes(d) ? drawings.filter((x) => x !== d) : [...drawings, d];
}
