/** A scripted voice for checks without a microphone: flat, then locked, then sharp. */
export function simulatedMidi(
  refMidi: number | null,
  beat: number,
  totalBeats: number,
): number | null {
  if (refMidi == null || totalBeats <= 0) return null;
  const t = Math.min(1, Math.max(0, beat / totalBeats));
  let cents: number;
  if (t < 0.28) cents = -80;
  else if (t < 0.42) cents = -80 * (1 - (t - 0.28) / 0.14);
  else if (t < 0.62) cents = 0;
  else if (t < 0.78) cents = 80 * ((t - 0.62) / 0.16);
  else cents = 80;
  const wobble = Math.sin(beat * 4.2) * 3;
  return refMidi + (cents + wobble) / 100;
}
