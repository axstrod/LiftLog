import { formatWeight, fromDisplay, kgToLb, lbToKg, roundTo, toDisplay } from '../units';

describe('units', () => {
  it('45 lb = 20.41 kg exactly per the international pound', () => {
    expect(lbToKg(45)).toBeCloseTo(20.41165665, 8);
  });
  it('round-trips kg -> lb -> kg with no drift', () => {
    for (const kg of [0.5, 20, 102.5, 227.5, 300]) {
      expect(lbToKg(kgToLb(kg))).toBeCloseTo(kg, 10);
      expect(fromDisplay(toDisplay(kg, 'lb'), 'lb')).toBeCloseTo(kg, 10);
    }
  });
  it('formats weights', () => {
    expect(formatWeight(102.5, 'kg')).toBe('102.5 kg');
    expect(formatWeight(100, 'kg')).toBe('100 kg');
    expect(formatWeight(lbToKg(225), 'lb')).toBe('225 lb');
    expect(formatWeight(lbToKg(2.5), 'lb', false)).toBe('2.5');
  });
  it('roundTo avoids float noise', () => {
    expect(roundTo(0.1 + 0.2, 0.1)).toBe(0.3);
    expect(roundTo(41.3, 2.5)).toBe(42.5);
  });
});
