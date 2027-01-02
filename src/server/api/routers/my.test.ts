import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toSavingsVisits, toYearReviewVisits } from "~/app/my/year/visits";
import { summarizeSavings } from "~/domain/savings";
import { summarizeYear } from "~/domain/year-review";
import * as schema from "~/server/db/schema";

vi.setSystemTime(new Date("2026-09-27T12:00:00Z"));
process.env.AUTH_SECRET ??= "test-secret";
vi.mock("~/server/auth", () => ({ auth: vi.fn() }));
const { createCaller } = await import("~/server/api/root");
const client = createClient({ url: ":memory:" });
const db = drizzle(client, { schema });
await migrate(db, { migrationsFolder: "drizzle" });
await db
  .insert(schema.users)
  .values({ id: "user-1", email: "user-1@example.com" });
const userId = "user-1";
const ctx = {
  db,
  session: { user: { id: userId }, expires: "2099-01-01" },
  headers: new Headers(),
} as unknown as Parameters<typeof createCaller>[0];

async function markVisited(
  exhibitionId: number,
  ...visits: (string | { visitedOn: string; note: string })[]
) {
  await db
    .insert(schema.userExhibitions)
    .values({ userId, exhibitionId, status: "visited" });
  await db.insert(schema.userExhibitionVisits).values(
    visits.map((visit) => ({
      userId,
      exhibitionId,
      ...(typeof visit === "string" ? { visitedOn: visit } : visit),
    })),
  );
}

afterEach(async () => {
  await client.execute("delete from kuraattori_user_exhibition_visit");
  await client.execute("delete from kuraattori_user_exhibition");
  await client.execute("delete from kuraattori_exhibition");
  await client.execute("delete from kuraattori_museum");
});

describe("my.list", () => {
  it("sorts interested exhibitions by closing, added, opening, and Finnish name", async () => {
    await db.insert(schema.museums).values({
      id: 1,
      source: "test",
      sourceId: "m1",
      name: "Museo",
      slug: "museo",
    });
    await db.insert(schema.exhibitions).values([
      {
        id: 1,
        source: "test",
        sourceId: "e1",
        museumId: 1,
        slug: "z",
        titleFi: "Zeta",
        startDate: "2026-01-01",
        endDate: "2026-10-01",
        sourcePayloadHash: "1",
      },
      {
        id: 2,
        source: "test",
        sourceId: "e2",
        museumId: 1,
        slug: "a",
        titleFi: "Åbo",
        startDate: "2026-11-01",
        endDate: "2026-12-01",
        sourcePayloadHash: "2",
      },
      {
        id: 3,
        source: "test",
        sourceId: "e3",
        museumId: 1,
        slug: "b",
        titleFi: "Ääni",
        startDate: "2026-10-01",
        endDate: null,
        sourcePayloadHash: "3",
      },
      {
        id: 4,
        source: "test",
        sourceId: "e4",
        museumId: 1,
        slug: "c",
        titleFi: "Öljy",
        startDate: "2026-01-01",
        endDate: "2026-09-01",
        sourcePayloadHash: "4",
      },
      {
        id: 5,
        source: "test",
        sourceId: "e5",
        museumId: 1,
        slug: "d",
        titleFi: "Aalto",
        startDate: "2026-10-01",
        endDate: "2026-10-01",
        sourcePayloadHash: "5",
      },
    ]);
    await db.insert(schema.userExhibitions).values(
      [1, 2, 3, 4, 5].map((exhibitionId) => ({
        userId,
        exhibitionId,
        status: "interested" as const,
        createdAt: new Date(`2026-08-0${exhibitionId}T12:00:00Z`),
      })),
    );
    const list = (sort?: "ending" | "added" | "opening" | "name") =>
      createCaller(ctx).my.list({ status: "interested", sort });
    expect((await list()).map((item) => item.id)).toEqual([1, 5, 2, 3, 4]);
    expect((await list("added")).map((item) => item.id)).toEqual([
      5, 4, 3, 2, 1,
    ]);
    expect((await list("opening")).map((item) => item.id)).toEqual([
      3, 5, 2, 1, 4,
    ]);
    expect((await list("name")).map((item) => item.id)).toEqual([
      5, 1, 2, 3, 4,
    ]);
    await expect(
      createCaller(ctx).my.list({
        status: "interested",
        sort: "visited-newest",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("sorts visits newest first by the latest visit and oldest first by the first, hidden entries by status dates", async () => {
    await db.insert(schema.museums).values({
      id: 1,
      source: "test",
      sourceId: "m1",
      name: "Museo",
      slug: "museo",
    });
    await db.insert(schema.exhibitions).values(
      [1, 2, 3, 4, 5, 6].map((id) => ({
        id,
        source: "test",
        sourceId: `e${id}`,
        museumId: 1,
        slug: `e${id}`,
        titleFi:
          id === 4 ? "Åbo" : id === 5 ? "Beta" : id === 6 ? "Aalto" : "Aalto",
        startDate: "2026-01-01",
        sourcePayloadHash: `${id}`,
      })),
    );
    await markVisited(1, "2026-01-15", "2026-03-01");
    await markVisited(2, "2026-02-01");
    await markVisited(3, "2026-01-01");
    await db.insert(schema.userExhibitions).values([
      {
        userId,
        exhibitionId: 4,
        status: "hidden",
        createdAt: new Date("2026-03-01T12:00:00Z"),
        updatedAt: new Date("2026-04-01T12:00:00Z"),
      },
      {
        userId,
        exhibitionId: 5,
        status: "hidden",
        createdAt: new Date("2026-05-01T12:00:00Z"),
      },
      {
        userId,
        exhibitionId: 6,
        status: "hidden",
        createdAt: new Date("2026-05-01T12:00:00Z"),
      },
    ]);
    const caller = createCaller(ctx);
    expect(
      (await caller.my.list({ status: "visited" })).map((item) => item.id),
    ).toEqual([1, 2, 3]);
    expect(
      (await caller.my.list({ status: "visited", sort: "visited-oldest" })).map(
        (item) => item.id,
      ),
    ).toEqual([3, 1, 2]);
    expect(
      (await caller.my.list({ status: "visited", sort: "name" })).map(
        (item) => item.id,
      ),
    ).toEqual([1, 2, 3]);
    expect(
      (await caller.my.list({ status: "hidden" })).map((item) => item.id),
    ).toEqual([5, 6, 4]);
    expect(
      (await caller.my.list({ status: "hidden", sort: "name" })).map(
        (item) => item.id,
      ),
    ).toEqual([6, 5, 4]);
  });

  it("joins museum details onto the user's exhibitions for a status", async () => {
    await db.insert(schema.museums).values({
      id: 1,
      source: "test",
      sourceId: "m1",
      name: "Ateneum",
      slug: "ateneum",
      city: "Helsinki",
    });
    await db.insert(schema.exhibitions).values([
      {
        id: 1,
        source: "test",
        sourceId: "e1",
        museumId: 1,
        slug: "interesting",
        titleFi: "Kiinnostava",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        sourcePayloadHash: "a",
      },
      {
        id: 2,
        source: "test",
        sourceId: "e2",
        museumId: 1,
        slug: "hidden-one",
        titleFi: "Piilotettu",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        sourcePayloadHash: "b",
      },
    ]);
    await db.insert(schema.userExhibitions).values([
      { userId, exhibitionId: 1, status: "interested" },
      { userId, exhibitionId: 2, status: "hidden" },
    ]);

    const interested = await createCaller(ctx).my.list({
      status: "interested",
    });
    expect(interested).toHaveLength(1);
    expect(interested[0]?.slug).toBe("interesting");
    expect(interested[0]?.museum.name).toBe("Ateneum");
    expect(interested[0]?.status).toBe("interested");

    const hidden = await createCaller(ctx).my.list({ status: "hidden" });
    expect(hidden.map((item) => item.slug)).toEqual(["hidden-one"]);
  });

  it("orders visited exhibitions by date and returns every visit with its private note", async () => {
    await db.insert(schema.museums).values({
      id: 1,
      source: "test",
      sourceId: "m1",
      name: "Ateneum",
      slug: "ateneum",
      city: "Helsinki",
    });
    await db.insert(schema.exhibitions).values([
      {
        id: 1,
        source: "test",
        sourceId: "e1",
        museumId: 1,
        slug: "older",
        titleFi: "Vanhempi",
        startDate: "2026-01-01",
        sourcePayloadHash: "a",
      },
      {
        id: 2,
        source: "test",
        sourceId: "e2",
        museumId: 1,
        slug: "newer",
        titleFi: "Uudempi",
        startDate: "2026-01-01",
        sourcePayloadHash: "b",
      },
    ]);
    await markVisited(1, { visitedOn: "2026-05-01", note: "Vanha muisto" });
    await markVisited(
      2,
      { visitedOn: "2026-06-01", note: "Ensikerta" },
      "2026-08-01",
    );

    const items = await createCaller(ctx).my.list({ status: "visited" });
    expect(items.map(({ slug }) => slug)).toEqual(["newer", "older"]);
    expect(
      items.map(({ visits }) =>
        visits.map(({ visitedOn, note }) => ({ visitedOn, note })),
      ),
    ).toEqual([
      [
        { visitedOn: "2026-08-01", note: null },
        { visitedOn: "2026-06-01", note: "Ensikerta" },
      ],
      [{ visitedOn: "2026-05-01", note: "Vanha muisto" }],
    ]);
  });

  it("counts every visit day in the year review and the Museokortti savings", async () => {
    await db.insert(schema.museums).values({
      id: 1,
      source: "test",
      sourceId: "m1",
      name: "Ateneum",
      slug: "ateneum",
      city: "Helsinki",
    });
    await db.insert(schema.exhibitions).values({
      id: 1,
      source: "test",
      sourceId: "e1",
      museumId: 1,
      slug: "twice",
      titleFi: "Kahdesti",
      startDate: "2026-01-01",
      museumCardEligible: true,
      admissionAdultCents: 1500,
      sourcePayloadHash: "a",
    });
    await markVisited(1, "2026-03-01", "2026-05-01");

    const items = await createCaller(ctx).my.list({ status: "visited" });
    expect(summarizeSavings(toSavingsVisits(items), 2026)?.savedCents).toBe(
      3000,
    );
    expect(summarizeYear(toYearReviewVisits(items, "fi"), 2026)).toMatchObject({
      visitCount: 2,
      museumCount: 1,
      firstVisit: { visitedAt: new Date("2026-03-01T12:00:00Z") },
      latestVisit: { visitedAt: new Date("2026-05-01T12:00:00Z") },
    });
  });
});

describe("my.endingSoonCount", () => {
  it("counts interested exhibitions ending within 7 days, ignoring other statuses and dates", async () => {
    await db.insert(schema.museums).values({
      id: 1,
      source: "test",
      sourceId: "m1",
      name: "Ateneum",
      slug: "ateneum",
      city: "Helsinki",
    });
    await db.insert(schema.exhibitions).values([
      {
        id: 1,
        source: "test",
        sourceId: "e1",
        museumId: 1,
        slug: "soon",
        titleFi: "Pian päättyvä",
        startDate: "2026-01-01",
        endDate: "2026-10-02",
        sourcePayloadHash: "a",
      },
      {
        id: 2,
        source: "test",
        sourceId: "e2",
        museumId: 1,
        slug: "later",
        titleFi: "Myöhemmin päättyvä",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        sourcePayloadHash: "b",
      },
      {
        id: 3,
        source: "test",
        sourceId: "e3",
        museumId: 1,
        slug: "visited-soon",
        titleFi: "Käyty, pian päättyvä",
        startDate: "2026-01-01",
        endDate: "2026-10-02",
        sourcePayloadHash: "c",
      },
    ]);
    await db.insert(schema.userExhibitions).values([
      { userId, exhibitionId: 1, status: "interested" },
      { userId, exhibitionId: 2, status: "interested" },
      { userId, exhibitionId: 3, status: "visited" },
    ]);

    const count = await createCaller(ctx).my.endingSoonCount();
    expect(count).toBe(1);
  });
});

describe("userExhibition visits", () => {
  const exhibitionId = 1;
  const caller = () => createCaller(ctx).userExhibition;
  const days = (visits: readonly { visitedOn: string }[]) =>
    visits.map((visit) => visit.visitedOn);
  async function seed() {
    await db.insert(schema.museums).values({
      id: 1,
      source: "test",
      sourceId: "m1",
      name: "Ateneum",
      slug: "ateneum",
    });
    await db.insert(schema.exhibitions).values({
      id: exhibitionId,
      source: "test",
      sourceId: "e1",
      museumId: 1,
      slug: "boundaries",
      titleFi: "Rajat",
      startDate: "2026-01-01",
      sourcePayloadHash: "a",
    });
  }
  async function state() {
    const [row] = await db
      .select({
        status: schema.userExhibitions.status,
        rating: schema.userExhibitions.rating,
      })
      .from(schema.userExhibitions);
    return row ?? null;
  }

  it("migrates only thumbs and preserves the visit", async () => {
    await seed();
    await caller().setStatus({
      exhibitionId,
      status: "visited",
      expected: null,
    });
    const migrateRatings = readFileSync("drizzle/0016_visit_stars.sql", "utf8");
    for (const [from, to] of [
      ["up", "4"],
      ["down", "2"],
      [null, null],
      ["5", "5"],
    ] as const) {
      await client.execute({
        sql: "UPDATE kuraattori_user_exhibition SET rating = ?",
        args: [from],
      });
      await client.execute(migrateRatings);
      expect(await state()).toEqual({ status: "visited", rating: to });
    }
    expect(await db.select().from(schema.userExhibitionVisits)).toHaveLength(1);
  });

  it("marks Käyty with today's visit, and a retried request keeps the visit and rating", async () => {
    await seed();
    const marked = await caller().setStatus({
      exhibitionId,
      status: "visited",
      expected: null,
    });
    expect(days(marked.visits)).toEqual(["2026-09-27"]);
    await caller().setRating({ exhibitionId, rating: "4" });
    const retried = await caller().setStatus({
      exhibitionId,
      status: "visited",
      expected: null,
    });
    expect(retried.visits).toEqual(marked.visits);
    expect(await state()).toEqual({ status: "visited", rating: "4" });
    await expect(
      caller().setStatus({
        exhibitionId: 999,
        status: "interested",
        expected: null,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("adds visits on distinct days, takes a retried add as done and refuses a second visit on a taken day", async () => {
    await seed();
    await markVisited(exhibitionId, "2026-09-27");
    await caller().setRating({ exhibitionId, rating: "2" });
    const add = { exhibitionId, visitedOn: "2026-09-01", note: " Toinen " };
    const added = await caller().addVisit(add);
    expect(
      added.visits.map(({ visitedOn, note }) => ({ visitedOn, note })),
    ).toEqual([
      { visitedOn: "2026-09-27", note: null },
      { visitedOn: "2026-09-01", note: "Toinen" },
    ]);
    expect((await caller().addVisit(add)).visits).toEqual(added.visits);
    await expect(
      caller().addVisit({ ...add, note: "Eri muisto" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      caller().updateVisit({
        exhibitionId,
        visitId: added.visits[1]!.id,
        visitedOn: "2026-09-27",
        note: "",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    for (const visitedOn of ["2025-12-31", "2026-09-28", "2026-02-30"])
      await expect(
        caller().addVisit({ exhibitionId, visitedOn, note: "" }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(await state()).toEqual({ status: "visited", rating: "2" });
    expect(await db.select().from(schema.userExhibitionVisits)).toHaveLength(2);
  });

  it("edits one visit's date and note and leaves the other visits alone", async () => {
    await seed();
    await markVisited(exhibitionId, "2026-09-27", {
      visitedOn: "2026-03-01",
      note: "Ensikerta",
    });
    const [latest, first] = (
      await caller().addVisit({
        exhibitionId,
        visitedOn: "2026-09-27",
        note: "",
      })
    ).visits;
    const edited = await caller().updateVisit({
      exhibitionId,
      visitId: first!.id,
      visitedOn: "2026-03-02",
      note: "Ensikerta, oikea päivä",
    });
    expect(edited.visits).toEqual([
      latest,
      {
        id: first!.id,
        visitedOn: "2026-03-02",
        note: "Ensikerta, oikea päivä",
      },
    ]);
    await expect(
      caller().updateVisit({
        exhibitionId,
        visitId: first!.id,
        visitedOn: "2025-12-31",
        note: "",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("removes a visit but never the last one, and a repeated removal succeeds", async () => {
    await seed();
    await markVisited(exhibitionId, "2026-09-27", "2026-09-01");
    const before = (
      await caller().addVisit({
        exhibitionId,
        visitedOn: "2026-09-27",
        note: "",
      })
    ).visits;
    const remove = { exhibitionId, visitId: before[1]!.id };
    expect(days((await caller().removeVisit(remove)).visits)).toEqual([
      "2026-09-27",
    ]);
    expect(days((await caller().removeVisit(remove)).visits)).toEqual([
      "2026-09-27",
    ]);
    await expect(
      caller().removeVisit({ exhibitionId, visitId: before[0]!.id }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await state()).toMatchObject({ status: "visited" });
  });

  it("leaving Käyty removes every visit, but not from a page showing an older status", async () => {
    await seed();
    await markVisited(exhibitionId, "2026-09-27", {
      visitedOn: "2026-09-01",
      note: "Muisto",
    });
    await caller().setRating({ exhibitionId, rating: "4" });
    await expect(
      caller().setStatus({
        exhibitionId,
        status: "hidden",
        expected: "interested",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await db.select().from(schema.userExhibitionVisits)).toHaveLength(2);

    const ids = (await db.select().from(schema.userExhibitionVisits))
      .sort((a, b) => b.visitedOn.localeCompare(a.visitedOn))
      .map((v) => v.id);
    await expect(
      caller().setStatus({
        exhibitionId,
        status: null,
        expected: "visited",
        expectedVisitIds: ids.slice(0, 1),
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    const hidden = await caller().setStatus({
      exhibitionId,
      status: "hidden",
      expected: "visited",
      expectedVisitIds: ids,
    });
    expect(hidden.visits).toEqual([]);
    expect(await state()).toEqual({ status: "hidden", rating: null });
    expect(await db.select().from(schema.userExhibitionVisits)).toEqual([]);

    await caller().setStatus({
      exhibitionId,
      status: null,
      expected: "hidden",
    });
    expect(await state()).toBeNull();
  });

  it("keeps another user's visits out of reach", async () => {
    await seed();
    await db
      .insert(schema.users)
      .values({ id: "user-2", email: "user-2@example.com" })
      .onConflictDoNothing();
    const [theirs] = await db
      .insert(schema.userExhibitionVisits)
      .values([
        { userId: "user-2", exhibitionId, visitedOn: "2026-09-01" },
        { userId: "user-2", exhibitionId, visitedOn: "2026-09-02" },
      ])
      .returning({ id: schema.userExhibitionVisits.id });
    await expect(
      caller().updateVisit({
        exhibitionId,
        visitId: theirs!.id,
        visitedOn: "2026-09-03",
        note: "",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await caller().removeVisit({ exhibitionId, visitId: theirs!.id });
    expect(await db.select().from(schema.userExhibitionVisits)).toHaveLength(2);
  });
});

describe("my.stamps", () => {
  it("returns the first visit per museum, ignoring other statuses", async () => {
    await db.insert(schema.museums).values([
      { id: 1, source: "test", sourceId: "m1", name: "A", slug: "a" },
      { id: 2, source: "test", sourceId: "m2", name: "B", slug: "b" },
    ]);
    await db.insert(schema.exhibitions).values(
      [1, 2, 3].map((id) => ({
        id,
        source: "test",
        sourceId: `e${id}`,
        museumId: id === 3 ? 2 : 1,
        slug: `e${id}`,
        titleFi: `E${id}`,
        startDate: "2026-01-01",
        sourcePayloadHash: String(id),
      })),
    );
    await markVisited(1, "2026-05-01", "2026-02-15");
    await markVisited(2, "2026-03-01");
    await db
      .insert(schema.userExhibitions)
      .values({ userId, exhibitionId: 3, status: "interested" });
    const stamps = await createCaller(ctx).my.stamps();
    expect([...stamps]).toEqual([[1, new Date("2026-02-15T12:00:00Z")]]);
  });
});
