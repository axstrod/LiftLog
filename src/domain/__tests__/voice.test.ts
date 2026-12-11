import { parseVoice, wordsToDigits } from '../voice';

const set = (weight: number | null, reps: number, extra: object = {}) => ({
  kind: 'set',
  weight,
  reps,
  unit: null,
  rpe: null,
  setType: null,
  ...extra,
});

describe('voice grammar', () => {
  const cases: [string, object][] = [
    ['100 for 8', set(100, 8)],
    ['100 x 8', set(100, 8)],
    ['100x8', set(100, 8)],
    ['100 times 8', set(100, 8)],
    ['100 by 8', set(100, 8)],
    ['100 kilos for 8', set(100, 8, { unit: 'kg' })],
    ['100kg for 8 reps', set(100, 8, { unit: 'kg' })],
    ['225 pounds for 5', set(225, 5, { unit: 'lb' })],
    ['225 lbs x 5', set(225, 5, { unit: 'lb' })],
    ['102.5 for 6', set(102.5, 6)],
    ['8 reps at 100', set(100, 8)],
    ['8 at 100 kg', set(100, 8, { unit: 'kg' })],
    ['100 for 8 RPE 8', set(100, 8, { rpe: 8 })],
    ['100 for 8 @ 8.5', set(100, 8, { rpe: 8.5 })],
    ['RPE 9 100 for 5', set(100, 5, { rpe: 9 })],
    ['60 for 10 warm up', set(60, 10, { setType: 'warmup' })],
    ['warmup 60 x 10', set(60, 10, { setType: 'warmup' })],
    ['80 for 12 drop set', set(80, 12, { setType: 'drop' })],
    ['70 for 15 to failure', set(70, 15, { setType: 'failure' })],
    ['bodyweight for 12', set(0, 12)],
    ['8 reps', set(null, 8)],
    ['one hundred for eight', set(100, 8)],
    ['a hundred and two point five for six', set(102.5, 6)],
    ['sixty for ten', set(60, 10)],
    ['one forty for five', set(140, 5)],
    ['Did 100 for 8!', set(100, 8)],
  ];
  it.each(cases)('%s', (text, expected) => expect(parseVoice(text)).toEqual(expected));

  it('commands', () => {
    expect(parseVoice('same again')).toEqual({ kind: 'repeat', rpe: null });
    expect(parseVoice('Same again RPE 9')).toEqual({ kind: 'repeat', rpe: 9 });
    expect(parseVoice('repeat')).toEqual({ kind: 'repeat', rpe: null });
    expect(parseVoice('undo')).toEqual({ kind: 'undo' });
    expect(parseVoice('delete last set')).toEqual({ kind: 'undo' });
    expect(parseVoice('bench is taken')).toEqual({ kind: 'swap' });
    expect(parseVoice('swap')).toEqual({ kind: 'swap' });
  });

  it('never guesses on unparseable input', () => {
    for (const t of ['', 'hello', 'how much should I lift', '100', 'for 8', 'rpe 8']) expect(parseVoice(t).kind).toBe('unknown');
  });

  it('ignores impossible RPE', () => expect(parseVoice('100 for 8 rpe 15')).toEqual(set(100, 8)));

  it('wordsToDigits', () => {
    expect(wordsToDigits('one hundred and twenty five')).toBe('125');
    expect(wordsToDigits('ninety and a half')).toBe('90.5');
    expect(wordsToDigits('a set')).toBe('a set');
  });
});

describe('gym number shorthand', () => {
  it.each([
    ['two twenty five for five', 225],
    ['one oh five for 8', 105],
    ['three fifteen for 3', 315],
  ])('%s', (text, w) => expect(parseVoice(text)).toMatchObject({ kind: 'set', weight: w }));
});
