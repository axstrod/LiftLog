import { readPlates, type PlateDetection } from '../plate-reading';

const p = (colour: PlateDetection['colour'], size: PlateDetection['size'] = 'large', confidence = 0.95): PlateDetection => ({
  colour,
  size,
  confidence,
});

describe('plate reading', () => {
  const opts = { barKg: 20 };

  it('reads a symmetric IWF-coloured bar', () => {
    const side = [p('red'), p('blue'), p('red', 'small')];
    expect(readPlates(side, side, opts)).toEqual({ ok: true, totalKg: 115, perSideKg: 47.5, perSide: [25, 20, 2.5] });
  });

  it('orders plates heaviest first whatever order they were seen in', () => {
    const r = readPlates([p('green'), p('red')], [p('red'), p('green')], opts);
    expect(r).toMatchObject({ ok: true, totalKg: 90, perSide: [25, 10] });
  });

  it('assumes symmetry when only one sleeve is visible', () => {
    expect(readPlates([p('red')], null, opts)).toMatchObject({ ok: true, totalKg: 70 });
  });

  it('adds collars', () => expect(readPlates([p('red')], null, { barKg: 20, collarKg: 2.5 })).toMatchObject({ totalKg: 75 }));

  it('flags sides that differ instead of guessing', () => {
    expect(readPlates([p('red')], [p('blue')], opts)).toEqual({ ok: false, reason: 'sides_differ', guessKg: null });
  });

  it('never guesses black plates unless the gym maps them', () => {
    expect(readPlates([p('black')], null, opts)).toMatchObject({ ok: false, reason: 'unreadable' });
    expect(readPlates([p('black')], null, { ...opts, colours: { 'black:large': 20 } })).toMatchObject({ ok: true, totalKg: 60 });
  });

  it('treats low-confidence plates as unreadable but pre-fills from the readable side', () => {
    expect(readPlates([p('red')], [p('red', 'large', 0.3)], opts)).toEqual({ ok: false, reason: 'unreadable', guessKg: 70 });
  });

  it('rejects loads the gym cannot build', () => {
    const inventory = [{ weightKg: 25, count: 2 }];
    expect(readPlates([p('red'), p('red')], null, { ...opts, inventory })).toMatchObject({
      ok: false,
      reason: 'not_in_inventory',
      guessKg: 120,
    });
    expect(readPlates([p('red')], null, { ...opts, inventory })).toMatchObject({ ok: true, totalKg: 70 });
  });

  it('an empty bar is a question, not an answer', () => {
    expect(readPlates([], [], opts)).toEqual({ ok: false, reason: 'no_plates_seen', guessKg: 20 });
  });
});
