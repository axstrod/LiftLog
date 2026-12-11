// Test helper: adapts sql.js (pure WASM SQLite) to the app's Db interface.
import initSqlJs from 'sql.js';
import type { BindValue, Db } from '@/data/db';

export async function createTestDb(): Promise<Db> {
  const SQL = await initSqlJs();
  const raw = new SQL.Database();
  const all = <T>(sql: string, params: BindValue[]): T[] => {
    const stmt = raw.prepare(sql);
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject() as T);
    stmt.free();
    return rows;
  };
  return {
    async execAsync(sql) {
      raw.exec(sql);
    },
    async runAsync(sql, params) {
      raw.run(sql, params);
    },
    async getAllAsync<T>(sql: string, params: BindValue[]) {
      return all<T>(sql, params);
    },
    async getFirstAsync<T>(sql: string, params: BindValue[]) {
      return all<T>(sql, params)[0] ?? null;
    },
  };
}
