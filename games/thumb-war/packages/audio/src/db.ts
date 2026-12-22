// Decibel helpers. Volume settings are stored in dB by the caller (bible §9); sliders map through these.

/** dB → linear amplitude. -Infinity → 0. */
export function dbToGain(db: number): number {
  if (db === -Infinity) return 0;
  return db === 0 ? 1 : Math.pow(10, db / 20);
}

/** Linear amplitude → dB. Zero or negative → -Infinity. */
export function gainToDb(gain: number): number {
  return gain > 0 ? 20 * Math.log10(gain) : -Infinity;
}

/**
 * Settings slider 0…1 → dB. The slider is squared first so the audible change spreads over the whole travel
 * (audio-design skill); 0 is true silence.
 */
export function sliderToDb(slider: number): number {
  const s = Math.min(1, Math.max(0, slider));
  if (s <= 0) return -Infinity;
  return s === 1 ? 0 : gainToDb(s * s);
}

/** Inverse of sliderToDb (for drawing a slider from a stored dB value). */
export function dbToSlider(db: number): number {
  if (db === -Infinity) return 0;
  return Math.min(1, Math.sqrt(dbToGain(db)));
}
