import { describe, expect, it, vi } from "vitest";

import { wrapD1ForReadBudget } from "./read-budget";

/**
 * A minimal D1-shaped stub. The critical case: two joined "tables" with a
 * colliding column name (`id`), which is exactly why Drizzle routes such
 * queries through `raw()` (positional arrays) instead of `all()`/`run()`
 * (object-keyed rows, where the second `id` would silently overwrite the
 * first) — the wrapper must never substitute one for the other.
 */
function fakeStatement(sql: string) {
  return {
    bind: vi.fn(() => fakeStatement(sql)),
    raw: vi.fn(async () => [
      [1, "a-source", 2, "b-source"],
      [3, "c-source", 4, "d-source"],
    ]),
    all: vi.fn(async () => ({
      success: true as const,
      meta: { rows_read: 7, rows_written: 0 },
      results: [{ id: 1, name: "a" }],
    })),
    run: vi.fn(async () => ({
      success: true as const,
      meta: { rows_read: 3, rows_written: 1 },
      results: [],
    })),
  };
}

function fakeDb() {
  return {
    prepare: vi.fn((sql: string) => fakeStatement(sql)),
  };
}

describe("wrapD1ForReadBudget", () => {
  it("returns raw()'s positional rows untouched, never reconstructed from an object-keyed run()", async () => {
    const db = fakeDb();
    const wrapped = wrapD1ForReadBudget(db as unknown as D1Database);
    const stmt = wrapped.prepare("select * from a join b").bind();
    const rows = await stmt.raw();
    expect(rows).toEqual([
      [1, "a-source", 2, "b-source"],
      [3, "c-source", 4, "d-source"],
    ]);
  });

  it("passes all() and run() results through unchanged", async () => {
    const db = fakeDb();
    const wrapped = wrapD1ForReadBudget(db as unknown as D1Database);
    const allResult = await wrapped.prepare("select 1").bind().all();
    expect(allResult.results).toEqual([{ id: 1, name: "a" }]);

    const runResult = await wrapped
      .prepare("insert into a values (1)")
      .bind()
      .run();
    expect(runResult.meta.rows_read).toBe(3);
  });

  it("runs batch() on the real database with the real statements, as D1's private fields require", async () => {
    class FakeStatement {
      #sql: string;
      constructor(sql: string) {
        this.#sql = sql;
      }
      bind() {
        return new FakeStatement(this.#sql);
      }
      static sqlOf(statement: FakeStatement) {
        return statement.#sql;
      }
    }
    class FakeD1 {
      #session = "primary";
      prepare(sql: string) {
        return new FakeStatement(sql);
      }
      async batch(statements: FakeStatement[]) {
        return statements.map((statement) => ({
          success: true as const,
          meta: {
            rows_read: FakeStatement.sqlOf(statement).length,
            session: this.#session,
          },
          results: [],
        }));
      }
    }
    const wrapped = wrapD1ForReadBudget(new FakeD1() as unknown as D1Database);
    const results = await wrapped.batch([
      wrapped.prepare("delete from a"),
      wrapped.prepare("insert into b values (?)").bind(1),
    ]);
    expect(results.map((result) => result.meta.rows_read)).toEqual([13, 24]);
  });
});
