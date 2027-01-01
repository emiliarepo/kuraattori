import { and, eq, inArray, ne } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

import { type VisitRating } from "~/domain/rating-nudges";
import { type Visit } from "~/domain/visits";
import { batchedByIds } from "~/server/api/batch";
import type { Db } from "~/server/db";
import {
  userExhibitionVisits as visits,
  userExhibitions,
} from "~/server/db/schema";

export const visitColumns = {
  id: visits.id,
  visitedOn: visits.visitedOn,
  note: visits.note,
};

export const visitsOf = (userId: string, exhibitionId: number) =>
  and(eq(visits.userId, userId), eq(visits.exhibitionId, exhibitionId));

/** The user's visits by exhibition, newest first; every exhibition when `exhibitionIds` is omitted. */
export async function loadVisits(
  db: Db,
  userId: string,
  exhibitionIds?: readonly number[],
): Promise<Map<number, Visit[]>> {
  const columns = { exhibitionId: visits.exhibitionId, ...visitColumns };
  const rows = exhibitionIds
    ? await batchedByIds(exhibitionIds, (batch) =>
        db
          .select(columns)
          .from(visits)
          .where(
            and(eq(visits.userId, userId), inArray(visits.exhibitionId, batch)),
          ),
      )
    : await db.select(columns).from(visits).where(eq(visits.userId, userId));
  rows.sort((a, b) => b.visitedOn.localeCompare(a.visitedOn) || b.id - a.id);
  const byExhibition = new Map<number, Visit[]>();
  for (const { exhibitionId, ...visit } of rows)
    byExhibition.set(exhibitionId, [
      ...(byExhibition.get(exhibitionId) ?? []),
      visit,
    ]);
  return byExhibition;
}

export async function loadExhibitionVisits(
  db: Db,
  userId: string,
  exhibitionId: number,
): Promise<Visit[]> {
  return (await loadVisits(db, userId, [exhibitionId])).get(exhibitionId) ?? [];
}

/**
 * Records a visit on `visitedOn` and marks the exhibition Käyty, in one batch.
 * A day already recorded is returned as is when the request matches it, so a
 * retry converges; only the companion can explicitly replace a same-day note.
 */
export async function addVisit(
  db: Db,
  userId: string,
  exhibitionId: number,
  visitedOn: string,
  {
    note,
    rating,
    replaceNote,
  }: { note?: string | null; rating?: VisitRating; replaceNote?: boolean } = {},
): Promise<Visit> {
  const state = and(
    eq(userExhibitions.userId, userId),
    eq(userExhibitions.exhibitionId, exhibitionId),
  );
  const insert = db
    .insert(visits)
    .values({ userId, exhibitionId, visitedOn, note: note ?? null });
  const save = replaceNote
    ? insert.onConflictDoUpdate({
        target: [visits.userId, visits.exhibitionId, visits.visitedOn],
        set: { note, updatedAt: new Date() },
      })
    : insert.onConflictDoNothing();
  const [, [inserted]] = await db.batch([
    db
      .insert(userExhibitions)
      .values({ userId, exhibitionId, status: "visited" })
      .onConflictDoUpdate({
        target: [userExhibitions.userId, userExhibitions.exhibitionId],
        set: { status: "visited", rating: null, updatedAt: new Date() },
        setWhere: ne(userExhibitions.status, "visited"),
      }),
    save.returning(visitColumns),
    ...(rating
      ? [
          db
            .update(userExhibitions)
            .set({ rating, updatedAt: new Date() })
            .where(state),
        ]
      : []),
  ]);
  if (inserted) return inserted;
  const [existing] = await db
    .select(visitColumns)
    .from(visits)
    .where(
      and(visitsOf(userId, exhibitionId), eq(visits.visitedOn, visitedOn)),
    );
  if (existing && (note === undefined || existing.note === note))
    return existing;
  throw new TRPCError({
    code: "CONFLICT",
    message: "A visit is already recorded on that day",
  });
}
