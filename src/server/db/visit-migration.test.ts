import { readFileSync, readdirSync } from "node:fs";
import { createClient, type Client } from "@libsql/client";
import { expect, it } from "vitest";

import { todayInHelsinki } from "~/domain/dates";

const migrations = readdirSync("drizzle")
  .filter((file) => file.endsWith(".sql"))
  .sort();
const visitMigration = migrations.findIndex((file) => file.startsWith("0015_"));

async function apply(client: Client, file: string) {
  for (const statement of readFileSync(`drizzle/${file}`, "utf8").split(
    "--> statement-breakpoint",
  ))
    if (statement.trim()) await client.execute(statement);
}

const legacyVisits = [
  "2026-09-27T12:00:00Z",
  "2026-01-15T21:30:00Z",
  "2026-01-15T22:30:00Z",
  "2026-03-28T22:30:00Z",
  "2026-03-29T00:30:00Z",
  "2026-07-01T20:30:00Z",
  "2026-07-01T21:30:00Z",
  "2026-10-24T21:30:00Z",
  "2026-10-25T00:30:00Z",
  "2026-10-25T22:30:00Z",
].map((iso) => new Date(iso));

it("turns every visited row into one visit on its Helsinki day and preserves edits during rollout", async () => {
  const client = createClient({ url: ":memory:" });
  for (const file of migrations.slice(0, visitMigration))
    await apply(client, file);
  await client.execute(
    "insert into kuraattori_user (id, email) values ('u', 'u@example.test')",
  );
  await client.execute(
    "insert into kuraattori_museum (id, source, sourceId, name, slug) values (1, 't', 'm', 'Museo', 'museo')",
  );
  const exhibitionIds = [...legacyVisits.keys(), 10, 11, 12];
  for (const id of exhibitionIds)
    await client.execute({
      sql: "insert into kuraattori_exhibition (id, source, sourceId, museumId, slug, titleFi, startDate, sourcePayloadHash) values (?, 't', ?, 1, ?, 'N', '2025-01-01', 'h')",
      args: [id, `e${id}`, `e${id}`],
    });
  for (const [id, visitedAt] of legacyVisits.entries())
    await client.execute({
      sql: "insert into kuraattori_user_exhibition (userId, exhibitionId, status, visitedAt, note) values ('u', ?, 'visited', ?, ?)",
      args: [id, visitedAt.getTime() / 1000, id === 0 ? "Muisto" : null],
    });
  const statusSetAt = new Date("2026-06-30T22:30:00Z");
  await client.execute({
    sql: "insert into kuraattori_user_exhibition (userId, exhibitionId, status, createdAt, updatedAt) values ('u', 10, 'visited', 0, ?), ('u', 11, 'interested', 0, null), ('u', 12, 'hidden', 0, null)",
    args: [statusSetAt.getTime() / 1000],
  });

  await apply(client, migrations[visitMigration]!);

  const visits = await client.execute(
    "select exhibitionId, visitedOn, note from kuraattori_user_exhibition_visit order by exhibitionId",
  );
  expect(visits.rows.map((row) => ({ ...row }))).toEqual([
    ...legacyVisits.map((visitedAt, id) => ({
      exhibitionId: id,
      visitedOn: todayInHelsinki(visitedAt),
      note: id === 0 ? "Muisto" : null,
    })),
    { exhibitionId: 10, visitedOn: "2026-07-01", note: null },
  ]);
  await client.execute(
    "update kuraattori_user_exhibition set visitedAt = unixepoch('2026-09-28 12:00'), note = 'Changed' where exhibitionId = 0",
  );
  const changed = await client.execute(
    "select visitedOn, note from kuraattori_user_exhibition_visit where exhibitionId = 0",
  );
  expect(changed.rows).toEqual([{ visitedOn: "2026-09-28", note: "Changed" }]);
  await client.execute(
    "update kuraattori_user_exhibition_visit set note = null, updatedAt = unixepoch() where exhibitionId = 0",
  );
  const legacy = await client.execute(
    "select note from kuraattori_user_exhibition where exhibitionId = 0",
  );
  expect(legacy.rows[0]!.note).toBeNull();
  await client.execute(
    "update kuraattori_user_exhibition set status = 'hidden' where exhibitionId = 1",
  );
  const cleared = await client.execute(
    "select * from kuraattori_user_exhibition_visit where exhibitionId = 1",
  );
  expect(cleared.rows).toHaveLength(0);
  const statuses = await client.execute(
    "select count(*) as n from kuraattori_user_exhibition",
  );
  expect(statuses.rows[0]!.n).toBe(exhibitionIds.length);
  client.close();
});
