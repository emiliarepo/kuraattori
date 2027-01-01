import { and, count, eq, gte, lte, min } from "drizzle-orm";
import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { withDetails } from "~/server/api/routers/exhibition";
import { todayInHelsinki } from "~/domain/dates";
import { localized } from "~/domain/localized";
import { MY_SORTS, type MySort } from "~/domain/my-sort";
import { INTL_LOCALE, LOCALES } from "~/i18n/locales";
import { visitDate, type Visit } from "~/domain/visits";
import {
  exhibitions,
  museums,
  userExhibitionVisits as visits,
  userExhibitions,
} from "~/server/db/schema";
import { loadVisits } from "~/server/visits";

const ENDING_SOON_WITHIN_DAYS = 7;
const sortInput = z
  .object({
    status: z.enum(["interested", "visited", "hidden"]),
    locale: z.enum(LOCALES).default("fi"),
    sort: z
      .enum([
        "ending",
        "added",
        "opening",
        "name",
        "visited-newest",
        "visited-oldest",
        "hidden-newest",
      ])
      .optional(),
  })
  .refine(
    ({ status, sort }) =>
      !sort || (MY_SORTS[status] as readonly string[]).includes(sort),
  );

function compareDates(a: Date | null, b: Date | null, descending = false) {
  const difference = (a?.getTime() ?? 0) - (b?.getTime() ?? 0);
  return descending ? -difference : difference;
}

function compareDays(a: string, b: string, descending = false) {
  return descending ? b.localeCompare(a) : a.localeCompare(b);
}

export const myRouter = createTRPCRouter({
  list: protectedProcedure.input(sortInput).query(async ({ ctx, input }) => {
    const userId = ctx.session.user.id;
    const statusRows = await ctx.db
      .select({
        exhibitionId: userExhibitions.exhibitionId,
        rating: userExhibitions.rating,
        createdAt: userExhibitions.createdAt,
        updatedAt: userExhibitions.updatedAt,
        exhibition: exhibitions,
        museum: museums,
      })
      .from(userExhibitions)
      .innerJoin(exhibitions, eq(exhibitions.id, userExhibitions.exhibitionId))
      .innerJoin(museums, eq(museums.id, exhibitions.museumId))
      .where(
        and(
          eq(userExhibitions.userId, userId),
          eq(userExhibitions.status, input.status),
        ),
      );
    if (!statusRows.length) return [];
    const [items, visitsById] = await Promise.all([
      withDetails(
        ctx.db,
        statusRows.map(({ exhibition, museum }) => ({ exhibition, museum })),
        userId,
      ),
      input.status === "visited"
        ? loadVisits(ctx.db, userId)
        : new Map<number, Visit[]>(),
    ]);
    const itemByMemberId = new Map(
      items.flatMap((item) => item.memberIds.map((id) => [id, item] as const)),
    );
    const sort: MySort = input.sort ?? MY_SORTS[input.status][0];
    const visitDay = (visits: readonly Visit[]) =>
      (sort === "visited-oldest" ? visits.at(-1) : visits[0])?.visitedOn ?? "";
    const visitsOf = (exhibitionId: number) =>
      visitsById.get(exhibitionId) ?? [];
    statusRows.sort((a, b) => {
      let order = 0;
      if (input.status === "visited")
        order = compareDays(
          visitDay(visitsOf(a.exhibitionId)),
          visitDay(visitsOf(b.exhibitionId)),
          sort !== "visited-oldest",
        );
      else if (sort === "added")
        order = compareDates(a.createdAt, b.createdAt, true);
      else if (input.status === "hidden")
        order = compareDates(
          a.updatedAt ?? a.createdAt,
          b.updatedAt ?? b.createdAt,
          true,
        );
      return order || a.exhibitionId - b.exhibitionId;
    });
    const seen = new Set<number>();
    const sorted = statusRows.flatMap((row) => {
      const item = itemByMemberId.get(row.exhibitionId);
      if (!item || seen.has(item.id)) return [];
      seen.add(item.id);
      return [
        {
          ...item,
          visits: visitsOf(row.exhibitionId),
          rating: row.rating,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          visitedCardEligible: row.exhibition.museumCardEligible,
          visitedAdmissionAdultCents: row.exhibition.admissionAdultCents,
          visitedMuseumId: row.exhibition.museumId,
        },
      ];
    });
    const today = todayInHelsinki();
    const collator = new Intl.Collator(INTL_LOCALE[input.locale]);
    sorted.sort((a, b) => {
      let order = 0;
      switch (sort) {
        case "ending": {
          const aEnded = a.endDate !== null && a.endDate < today;
          const bEnded = b.endDate !== null && b.endDate < today;
          order =
            Number(aEnded) - Number(bEnded) ||
            (a.endDate ?? "9999-12-31").localeCompare(
              b.endDate ?? "9999-12-31",
            );
          break;
        }
        case "added":
          order = compareDates(a.createdAt, b.createdAt, true);
          break;
        case "opening":
          order =
            Number(a.startDate <= today) - Number(b.startDate <= today) ||
            a.startDate.localeCompare(b.startDate);
          break;
        case "name":
          order = collator.compare(
            localized(a, "title", input.locale).text,
            localized(b, "title", input.locale).text,
          );
          break;
        case "visited-newest":
          order = compareDays(visitDay(a.visits), visitDay(b.visits), true);
          break;
        case "visited-oldest":
          order = compareDays(visitDay(a.visits), visitDay(b.visits));
          break;
        case "hidden-newest":
          order = compareDates(
            a.updatedAt ?? a.createdAt,
            b.updatedAt ?? b.createdAt,
            true,
          );
          break;
      }
      return order || a.id - b.id;
    });
    return sorted;
  }),
  /** First visit per museum: the Museopassi stamps. */
  stamps: protectedProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db
      .select({
        museumId: exhibitions.museumId,
        firstVisitedOn: min(visits.visitedOn),
      })
      .from(visits)
      .innerJoin(exhibitions, eq(exhibitions.id, visits.exhibitionId))
      .where(eq(visits.userId, ctx.session.user.id))
      .groupBy(exhibitions.museumId);
    return new Map(
      rows.flatMap((row) =>
        row.firstVisitedOn
          ? [[row.museumId, visitDate(row.firstVisitedOn)] as const]
          : [],
      ),
    );
  }),
  /** Drives the Omat tab dot: interested exhibitions ending within a week. */
  endingSoonCount: protectedProcedure.query(async ({ ctx }) => {
    const today = todayInHelsinki();
    const until = new Date(`${today}T00:00:00Z`);
    until.setUTCDate(until.getUTCDate() + ENDING_SOON_WITHIN_DAYS);
    const [row] = await ctx.db
      .select({ count: count() })
      .from(userExhibitions)
      .innerJoin(exhibitions, eq(exhibitions.id, userExhibitions.exhibitionId))
      .where(
        and(
          eq(userExhibitions.userId, ctx.session.user.id),
          eq(userExhibitions.status, "interested"),
          gte(exhibitions.endDate, today),
          lte(exhibitions.endDate, until.toISOString().slice(0, 10)),
        ),
      );
    return row?.count ?? 0;
  }),
});
