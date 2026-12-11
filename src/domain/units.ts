import type { Unit } from './types';

/** Exact international avoirdupois pound. */
export const KG_PER_LB = 0.45359237;

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

/** Convert a stored kg value to the user's display unit. */
export function toDisplay(kg: number, unit: Unit): number {
  return unit === 'kg' ? kg : kgToLb(kg);
}

/** Convert a value the user typed (in their unit) to kg for storage. */
export function fromDisplay(value: number, unit: Unit): number {
  return unit === 'kg' ? value : lbToKg(value);
}

/** Round to the nearest multiple of `step` (e.g. 0.5 kg), avoiding float noise. */
export function roundTo(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(Math.round(value / step) * step * 1e6) / 1e6;
}

/**
 * Format a stored kg weight for display. kg shows to 0.1 kg and lb to 0.1 lb, with
 * trailing ".0" removed, so 102.5 kg -> "102.5 kg" and 20.41166 kg in lb -> "45 lb".
 */
export function formatWeight(kg: number, unit: Unit, withUnit = true): string {
  const v = roundTo(toDisplay(kg, unit), 0.1);
  const text = Number.isInteger(v) ? v.toFixed(0) : v.toFixed(1);
  return withUnit ? `${text} ${unit}` : text;
}
