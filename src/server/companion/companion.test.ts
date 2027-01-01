import { eq } from "drizzle-orm";
import { z } from "zod";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import site from "../../../integrations/sites/worker";
import type { Db } from "~/server/db";
import * as schema from "~/server/db/schema";
import { addDays, todayInHelsinki } from "~/domain/dates";

process.env.AUTH_SECRET ??= "test-secret";
vi.mock("~/server/auth", () => ({ auth: vi.fn() }));
const { handleCompanion } = await import("./http");
const key = "a".repeat(64);
const today = todayInHelsinki();
const yesterday = addDays(today, -1);
const config = { userId: "me", key, write: true };
const env = { KURAATTORI_OWNER: "site-owner", KURAATTORI_KEY: key };
let db: ReturnType<typeof drizzle<typeof schema>>;
const getDb = async () => db as unknown as Db;
function request(body: unknown, token = key) {
  return new Request("https://example.test/api/companion", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}
function call(body: unknown, settings = config) {
  return handleCompanion(request(body), JSON.stringify(settings), getDb);
}
function rpc(method: string, params: unknown = {}, owner = "site-owner") {
  return site.fetch(
    new Request("https://example.test/mcp", {
      method: "POST",
      headers: {
        "oai-authenticated-user-id": owner,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", method, id: 1, params }),
    }),
    env,
  );
}

beforeEach(async () => {
  const client = createClient({ url: ":memory:" });
  db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  await db
    .insert(schema.users)
    .values(["me", "other"].map((id) => ({ id, email: id + "@example.test" })));
  await db.insert(schema.museums).values({
    id: 1,
    name: "Museo",
    slug: "museo",
    source: "fixture",
    sourceId: "m",
    city: "Tampere",
  });
  await db.insert(schema.categories).values({
    id: 1,
    name: "Taide",
    slug: "taide",
    source: "fixture",
    sourceId: "c",
  });
  await db.insert(schema.exhibitions).values(
    [1, 2].map((id) => ({
      id,
      titleFi: "Taide " + id,
      slug: "t" + id,
      sourceId: "e" + id,
      source: "fixture",
      sourcePayloadHash: "abc",
      museumId: 1,
      startDate: id === 1 ? yesterday : today,
      endDate: addDays(today, 2),
    })),
  );
  await db
    .insert(schema.exhibitionCategories)
    .values({ exhibitionId: 1, categoryId: 1 });
  await db.insert(schema.userExhibitions).values({
    userId: "other",
    exhibitionId: 2,
    status: "visited",
    rating: "down",
  });
  await db.insert(schema.userExhibitionVisits).values({
    userId: "other",
    exhibitionId: 2,
    visitedOn: today,
    note: "private",
  });
});
afterEach(() => {
  db.$client.close();
  vi.unstubAllGlobals();
});

it("accepts a key without an expiry and honors an explicit future date", async () => {
  for (const settings of [config, { ...config, expires: addDays(today, 1) }]) {
    const response = await call({ action: "history" }, settings);
    expect(response.status).toBe(200);
  }
});

it("fails closed before looking up data, including after expiry", async () => {
  const noDb = vi.fn(getDb);
  for (const [secret, token, status] of [
    [undefined, key, 404],
    ["{}", key, 404],
    [JSON.stringify(config), "b".repeat(64), 401],
    [JSON.stringify({ ...config, expires: today }), key, 401],
    [JSON.stringify({ ...config, expires: "" }), key, 404],
  ] as const) {
    const res = await handleCompanion(
      request({ action: "profile" }, token),
      secret,
      noDb,
    );
    expect(res.status).toBe(status);
    expect(res.headers.get("cache-control")).toContain("no-store");
  }
  expect(noDb).not.toHaveBeenCalled();
  expect((await call({ action: "profile", userId: "other" })).status).toBe(400);
  expect(
    (await call({ action: "history" }, { ...config, userId: "deleted" }))
      .status,
  ).toBe(401);
  expect(await (await call({ action: "history" })).json()).toMatchObject({
    result: { items: [] },
  });
});

it("checks every write permission and rejects out-of-range dates", async () => {
  for (const body of [
    { action: "visit", exhibitionId: 1, visitedOn: today },
    { action: "follow", museumId: 1, following: true },
    { action: "watch", exhibitionId: 1, interested: true },
    { action: "interest", categoryId: 1, weight: 1 },
  ]) {
    expect((await call(body, { ...config, write: false })).status).toBe(403);
  }
  for (const visitedOn of [
    "2026-02-30",
    addDays(today, -2),
    addDays(today, 1),
  ]) {
    expect(
      (await call({ action: "visit", exhibitionId: 1, visitedOn })).status,
    ).toBe(400);
  }
  expect(
    (await call({ action: "discover", from: today, to: addDays(today, 7) }))
      .status,
  ).toBe(400);
});

it("records each day once, keeps notes and ratings and compares the museum to the latest visit", async () => {
  const watch = { action: "watch", exhibitionId: 1, interested: true };
  const visit = { action: "visit", exhibitionId: 1, visitedOn: yesterday };
  for (const body of [watch, watch, { ...visit, rating: "up" }])
    expect((await call(body)).status).toBe(200);
  for (const note of ["   ", "x".repeat(501)]) {
    expect((await call({ ...visit, rating: "down", note })).status).toBe(400);
  }
  expect((await call({ ...visit, note: "  secret  " })).status).toBe(200);
  expect(await (await call(visit)).json()).toMatchObject({
    result: { rating: "up", visits: [yesterday] },
  });
  expect((await call(watch)).status).toBe(409);
  await call({ ...watch, interested: false });
  expect(
    await (await call({ action: "museum", museumId: 1 })).json(),
  ).toMatchObject({
    result: {
      lastVisit: yesterday,
      items: [{ openedSince: true }, { openedSince: false }],
    },
  });

  expect(
    await (await call({ ...visit, visitedOn: today })).json(),
  ).toMatchObject({ result: { rating: "up", visits: [today, yesterday] } });
  const read = await (await call({ action: "history" })).json();
  expect(read).toEqual({
    today,
    result: {
      items: [
        expect.objectContaining({
          rating: "up",
          visitedOn: today,
          visits: [today, yesterday],
          categories: ["Taide"],
        }),
      ],
      nextOffset: null,
    },
  });
  expect(JSON.stringify(read)).not.toContain("secret");
  expect(
    await db
      .select({
        visitedOn: schema.userExhibitionVisits.visitedOn,
        note: schema.userExhibitionVisits.note,
      })
      .from(schema.userExhibitionVisits)
      .where(eq(schema.userExhibitionVisits.userId, "me")),
  ).toEqual(
    expect.arrayContaining([
      { visitedOn: yesterday, note: "secret" },
      { visitedOn: today, note: null },
    ]),
  );
  expect(
    await (await call({ action: "museum", museumId: 1 })).json(),
  ).toMatchObject({
    result: {
      lastVisit: today,
      items: [{ openedSince: false }, { openedSince: false }],
    },
  });
});

it("routes Sites MCP tools through the authenticated API without accepting a forged action or a viewer", async () => {
  const forward = vi.fn(async (url: string, init: RequestInit) =>
    handleCompanion(new Request(url, init), JSON.stringify(config), getDb),
  );
  vi.stubGlobal("fetch", forward);
  expect(await (await rpc("server/discover")).json()).toMatchObject({
    result: { capabilities: { tools: {} } },
  });
  const list = z
    .object({
      result: z.object({
        tools: z.array(
          z.object({
            name: z.string(),
            annotations: z.object({ readOnlyHint: z.boolean() }),
          }),
        ),
      }),
    })
    .parse(await (await rpc("tools/list")).json());
  expect(
    list.result.tools
      .filter((t) => !t.annotations.readOnlyHint)
      .map((t) => t.name),
  ).toEqual(["visit", "watch", "follow", "interest"]);
  for (const owner of ["", "viewer"])
    expect(
      await (await rpc("tools/call", { name: "history" }, owner)).json(),
    ).toHaveProperty("error");
  expect(
    await (
      await rpc("tools/call", {
        name: "history",
        arguments: { action: "visit" },
      })
    ).json(),
  ).toHaveProperty("error");
  expect(forward).not.toHaveBeenCalled();
  async function run(name: string, args: unknown = {}) {
    const response = z
      .object({
        result: z.object({
          isError: z.boolean(),
          content: z.tuple([z.object({ text: z.string() })]),
        }),
      })
      .parse(await (await rpc("tools/call", { name, arguments: args })).json());
    expect(response.result.isError).toBe(false);
    return JSON.parse(response.result.content[0].text) as unknown;
  }
  expect(await run("exhibition", { exhibitionId: 1 })).toMatchObject({
    result: { title: "Taide 1", museum: "Museo", status: null },
  });
  await run("follow", { museumId: 1, following: true });
  await run("interest", { categoryId: 1, weight: 2 });
  expect(await run("profile")).toMatchObject({
    result: { following: [{ name: "Museo" }], interests: [{ weight: 2 }] },
  });
  expect(
    await run("discover", { query: "tampere", from: today, to: today }),
  ).toMatchObject({
    result: {
      items: [
        { exhibitionId: 1, hours: [{ hours: "unknown" }] },
        { exhibitionId: 2, status: null },
      ],
    },
  });
  expect(await run("recommendations")).toMatchObject({
    result: { items: [{ exhibitionId: 1 }] },
  });
  await run("watch", { exhibitionId: 1, interested: true });
  expect(await run("watchlist")).toMatchObject({
    result: { items: [{ exhibitionId: 1 }] },
  });
  const receipt = await run("visit", {
    exhibitionId: 1,
    visitedOn: today,
    rating: "up",
    note: "Valo oli upea.",
  });
  expect(receipt).toMatchObject({
    result: { noteSaved: true, rating: "up", visitedOn: today },
  });
  expect(JSON.stringify(receipt)).not.toContain("Valo oli upea.");
  expect(await db.select().from(schema.userExhibitions)).toContainEqual(
    expect.objectContaining({
      userId: "me",
      exhibitionId: 1,
      status: "visited",
      rating: "up",
    }),
  );
  expect(await db.select().from(schema.userExhibitionVisits)).toContainEqual(
    expect.objectContaining({
      userId: "me",
      exhibitionId: 1,
      visitedOn: today,
      note: "Valo oli upea.",
    }),
  );
  expect(await run("history")).toMatchObject({
    result: { items: [{ rating: "up" }] },
  });
  expect(await run("museums", { query: "museo" })).toMatchObject({
    result: { items: [{ museumId: 1 }] },
  });
  expect(await run("museum", { museumId: 1 })).toMatchObject({
    result: { lastVisit: today },
  });
});
