import { orderByUpNext } from '../rotation';

it('rotates saved workouts: least recently used first, unused first of all', () => {
  const t = [{ id: 'push' }, { id: 'pull' }, { id: 'legs' }];
  const sessions = [
    { templateId: 'push', startedAt: '2026-12-07T10:00:00Z' },
    { templateId: 'pull', startedAt: '2026-12-08T10:00:00Z' },
    { templateId: null, startedAt: '2026-12-09T10:00:00Z' },
  ];
  expect(orderByUpNext(t, sessions).map((x) => x.id)).toEqual(['legs', 'push', 'pull']);
  expect(orderByUpNext(t, [...sessions, { templateId: 'legs', startedAt: '2026-12-10T10:00:00Z' }]).map((x) => x.id)).toEqual([
    'push',
    'pull',
    'legs',
  ]);
});
