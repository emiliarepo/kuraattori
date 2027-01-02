import { listCategories } from "~/server/api/routers/category";
import { getActiveExhibitionPool } from "~/server/cache/active-pool";
import { getRelevance } from "~/domain/relevance";
import { loadPreferences } from "~/server/api/routers/trip";
import {
  loadCategoryIds,
  loadHiddenMatcher,
} from "~/server/api/routers/exhibition";
import { and, desc, eq, max, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { datesInRange, todayInHelsinki } from "~/domain/dates";
import { hoursOn } from "~/domain/opening-hours";
import { createCaller } from "~/server/api/root";
import type { Db } from "~/server/db";
import {
  exhibitions,
  museums,
  userExhibitionVisits as visits,
  userExhibitions as state,
} from "~/server/db/schema";
import { loadVisits } from "~/server/visits";
import type { Visit } from "~/domain/visits";
import type { Command } from "./commands";
import { saveExhibition, saveInterest } from "./write";

const pageSize = 20;
function page<T>(items: T[], offset: number) {
  return {
    items: items.slice(offset, offset + pageSize),
    nextOffset: items.length > offset + pageSize ? offset + pageSize : null,
  };
}
function summary(
  show: typeof exhibitions.$inferSelect,
  museum: typeof museums.$inferSelect,
) {
  return {
    exhibitionId: show.id,
    title: show.titleFi,
    museumId: museum.id,
    museum: museum.name,
    city: museum.city,
    start: show.startDate,
    end: show.endDate,
    path: `/exhibitions/${show.slug}`,
    museumCard: show.museumCardEligible,
    lastSeen: todayInHelsinki(show.lastSeenAt),
  };
}

async function atMuseum(
  db: Db,
  userId: string,
  museumId: number,
  offset: number,
  today: string,
) {
  const [museum] = await db
    .select()
    .from(museums)
    .where(eq(museums.id, museumId));
  if (!museum) throw new TRPCError({ code: "NOT_FOUND" });
  const [last] = await db
    .select({ date: max(visits.visitedOn) })
    .from(visits)
    .innerJoin(exhibitions, eq(exhibitions.id, visits.exhibitionId))
    .where(and(eq(exhibitions.museumId, museumId), eq(visits.userId, userId)));
  const lastVisit = last?.date ?? null;
  const rows = await db
    .select({ show: exhibitions, status: state.status })
    .from(exhibitions)
    .leftJoin(
      state,
      and(eq(state.exhibitionId, exhibitions.id), eq(state.userId, userId)),
    )
    .where(
      and(
        eq(exhibitions.museumId, museumId),
        eq(exhibitions.kind, "exhibition"),
      ),
    )
    .orderBy(desc(exhibitions.startDate), desc(exhibitions.id))
    .limit(pageSize + 1)
    .offset(offset);
  return {
    museum: museum.name,
    lastVisit,
    openingHours: museum.openingHours,
    nextOffset: rows.length > pageSize ? offset + pageSize : null,
    items: rows.slice(0, pageSize).map(({ show, status }) => ({
      ...summary(show, museum),
      status,
      openedSince: lastVisit
        ? show.startDate > lastVisit && show.startDate <= today
        : null,
      endedSince:
        lastVisit && show.endDate
          ? show.endDate >= lastVisit && show.endDate < today
          : null,
    })),
  };
}

export async function companion(db: Db, userId: string, input: Command) {
  const today = todayInHelsinki();
  const api = createCaller({
    db,
    headers: new Headers(),
    session: { user: { id: userId }, expires: new Date().toISOString() },
  });
  switch (input.action) {
    case "exhibition": {
      const [row] = await db
        .select({ show: exhibitions, museum: museums, status: state.status })
        .from(exhibitions)
        .innerJoin(museums, eq(museums.id, exhibitions.museumId))
        .leftJoin(
          state,
          and(eq(state.exhibitionId, exhibitions.id), eq(state.userId, userId)),
        )
        .where(
          and(
            eq(exhibitions.id, input.exhibitionId),
            eq(exhibitions.kind, "exhibition"),
          ),
        );
      if (!row) throw new TRPCError({ code: "NOT_FOUND" });
      const { show, museum, status } = row;
      return {
        ...summary(show, museum),
        status,
        description: show.descriptionFi?.slice(0, 3000),
        address: museum.address,
        admission: show.admissionText,
        openingHours: museum.openingHours,
        freeDays: museum.freeDays,
        website: museum.websiteUrl,
        source: show.sourceUrl,
        lastImportAt: await api.meta.lastImportAt(),
      };
    }
    case "profile": {
      const [profile, categories, following] = await Promise.all([
        api.profile.get(),
        api.category.list(),
        api.museum.followed(),
      ]);
      return {
        regions: profile.regions,
        formats: profile.formats,
        keywords: profile.keywords,
        interests: categories.map(({ id, name }) => ({
          categoryId: id,
          name,
          weight:
            profile.interests.find((i) => i.categoryId === id)?.weight ?? 0,
        })),
        following: following.map(({ id, name }) => ({ museumId: id, name })),
      };
    }
    case "recommendations":
      return {
        items: (await api.recommendation.forYou({ limit: 20 })).map(
          ({ exhibition, museum, reasons }) => ({
            ...summary(exhibition, museum),
            reasons,
          }),
        ),
      };
    case "watchlist":
    case "history": {
      const history = input.action === "history";
      const latest = db
        .select({
          exhibitionId: visits.exhibitionId,
          visitedOn: max(visits.visitedOn).as("visitedOn"),
        })
        .from(visits)
        .where(eq(visits.userId, userId))
        .groupBy(visits.exhibitionId)
        .as("latest");
      const items = await db
        .select({ show: exhibitions, museum: museums, rating: state.rating })
        .from(state)
        .innerJoin(exhibitions, eq(exhibitions.id, state.exhibitionId))
        .innerJoin(museums, eq(museums.id, exhibitions.museumId))
        .leftJoin(latest, eq(latest.exhibitionId, state.exhibitionId))
        .where(
          and(
            eq(state.userId, userId),
            eq(state.status, history ? "visited" : "interested"),
          ),
        )
        .orderBy(
          ...(history
            ? [desc(latest.visitedOn)]
            : [
                sql`coalesce(${exhibitions.endDate}, '9999-12-31') < ${today}`,
                sql`coalesce(${exhibitions.endDate}, '9999-12-31')`,
              ]),
          exhibitions.id,
        )
        .limit(pageSize + 1)
        .offset(input.offset);
      const rows = items.slice(0, pageSize);
      const shownIds = rows.map((r) => r.show.id);
      const [ids, categories, visitsById] = await Promise.all([
        loadCategoryIds(db, shownIds),
        api.category.list(),
        history ? loadVisits(db, userId, shownIds) : new Map<number, Visit[]>(),
      ]);
      const names = new Map(categories.map((c) => [c.id, c.name]));
      return {
        nextOffset: items.length > pageSize ? input.offset + pageSize : null,
        items: rows.map(({ show, museum, rating }) => {
          const days = (visitsById.get(show.id) ?? []).map((v) => v.visitedOn);
          return {
            ...summary(show, museum),
            categories: ids.get(show.id)?.map((id) => names.get(id)) ?? [],
            visitedOn: days[0] ?? null,
            visits: days,
            rating,
          };
        }),
      };
    }
    case "museums": {
      const query = input.query.toLocaleLowerCase("fi");
      return page(
        (await api.museum.list())
          .filter((m) =>
            [m.name, m.city].some((v) =>
              v?.toLocaleLowerCase("fi").includes(query),
            ),
          )
          .map((m) => ({
            museumId: m.id,
            name: m.name,
            city: m.city,
            website: m.websiteUrl,
          })),
        input.offset,
      );
    }
    case "discover":
      return discover(db, userId, input, today);
    case "museum":
      return atMuseum(db, userId, input.museumId, input.offset, today);
    case "watch":
    case "visit":
      return saveExhibition(db, userId, input, today);
    case "interest":
      return saveInterest(db, userId, input);
    case "follow":
      return input.following
        ? api.museum.follow({ museumId: input.museumId })
        : api.museum.unfollow({ museumId: input.museumId });
  }
}

export async function discover(
  db: Db,
  userId: string,
  input: Extract<Command, { action: "discover" }>,
  today: string,
) {
  if (input.from < today) throw new TRPCError({ code: "BAD_REQUEST" });
  const [pool, hidden, preferences, categories, states] = await Promise.all([
    getActiveExhibitionPool(db),
    loadHiddenMatcher(db, userId),
    loadPreferences(db, userId),
    listCategories(db),
    db
      .select({ id: state.exhibitionId, status: state.status })
      .from(state)
      .where(eq(state.userId, userId)),
  ]);
  const statuses = new Map(states.map((r) => [r.id, r.status]));
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const days = datesInRange(input.from, input.to, 7);
  const query = input.query.toLocaleLowerCase("fi");
  const matches = pool
    .flatMap(({ exhibition: show, museum: m, categoryIds }) => {
      if (
        hidden(show) ||
        show.startDate > input.to ||
        (show.endDate && show.endDate < input.from) ||
        ![show.titleFi, m.city, m.name].some((v) =>
          v?.toLocaleLowerCase("fi").includes(query),
        )
      )
        return [];
      const relevance = getRelevance(
        { categoryIds, region: m.region, museumId: m.id, firstSeenAt: null },
        preferences,
        today,
      );
      return [{ show, m, categoryIds, relevance }];
    })
    .sort(
      (a, b) =>
        b.relevance.score - a.relevance.score ||
        (a.show.endDate ?? "9999").localeCompare(b.show.endDate ?? "9999") ||
        a.show.id - b.show.id,
    );
  const result = page(matches, input.offset);
  return {
    ...result,
    items: result.items.map(({ show, m, categoryIds, relevance }) => ({
      ...summary(show, m),
      status: statuses.get(show.id) ?? null,
      categories: categoryIds.map((id) => names.get(id)),
      excluded: relevance.hasExcludedMatch,
      reasons: relevance.reasons,
      hours: days
        .filter(
          (d) => d >= show.startDate && (!show.endDate || d <= show.endDate),
        )
        .map((day) => {
          const h = hoursOn(m.openingHours?.days, day);
          return {
            day,
            hours:
              h === undefined
                ? ("unknown" as const)
                : (h ?? ("closed" as const)),
            free: m.freeDays?.includes(day) ?? false,
          };
        }),
      exceptions: m.openingHours?.note,
      website: m.websiteUrl,
    })),
  };
}
