import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { create } from 'zustand';
import type { Db } from '@/data/db';

/** Bumped after every write so open screens reload. */
export const useDataVersion = create<{ version: number; bump: () => void }>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));

export function useDb(): Db {
  return useSQLiteContext() as unknown as Db;
}

/** Run a write, then tell every screen to reload. */
export function useWrite() {
  const db = useDb();
  const bump = useDataVersion((s) => s.bump);
  return useCallback(
    async <T,>(fn: (db: Db) => Promise<T>): Promise<T> => {
      const r = await fn(db);
      bump();
      return r;
    },
    [db, bump],
  );
}

/** Load data from the database; reloads on screen focus and after any write. */
export function useQuery<T>(load: (db: Db) => Promise<T>, deps: unknown[] = []): { data: T | undefined; reload: () => void } {
  const db = useDb();
  const version = useDataVersion((s) => s.version);
  const [data, setData] = useState<T>();
  const key = JSON.stringify(deps);
  const run = useCallback(() => {
    let alive = true;
    load(db)
      .then((d) => alive && setData(d))
      .catch((e) => console.warn('query failed', e));
    return () => {
      alive = false;
    };
    // `load` is usually an inline function; `deps` (via key) says when it really changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, key]);
  useEffect(run, [run, version]);
  useFocusEffect(run);
  return { data, reload: run };
}
