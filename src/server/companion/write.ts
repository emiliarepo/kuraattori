import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import type { Db } from "~/server/db";
import {
  categories,
  exhibitions,
  userExhibitions as state,
  userInterests,
} from "~/server/db/schema";
import { addVisit, loadExhibitionVisits } from "~/server/visits";
import type { Command } from "./commands";

export async function saveInterest(
  db: Db,
  userId: string,
  input: Extract<Command, { action: "interest" }>,
) {
  const { categoryId, weight } = input;
  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, categoryId));
  if (!category) throw new TRPCError({ code: "NOT_FOUND" });
  if (weight === 0) {
    await db
      .delete(userInterests)
      .where(
        and(
          eq(userInterests.userId, userId),
          eq(userInterests.categoryId, categoryId),
        ),
      );
  } else {
    await db
      .insert(userInterests)
      .values({ userId, categoryId, weight })
      .onConflictDoUpdate({
        target: [userInterests.userId, userInterests.categoryId],
        set: { weight },
      });
  }
  return { categoryId, weight };
}

export async function saveExhibition(
  db: Db,
  userId: string,
  input: Extract<Command, { action: "visit" | "watch" }>,
  today: string,
) {
  const { exhibitionId } = input;
  const [show] = await db
    .select({
      title: exhibitions.titleFi,
      start: exhibitions.startDate,
      end: exhibitions.endDate,
    })
    .from(exhibitions)
    .where(
      and(eq(exhibitions.id, exhibitionId), eq(exhibitions.kind, "exhibition")),
    );
  if (!show) throw new TRPCError({ code: "NOT_FOUND" });
  const target = [state.userId, state.exhibitionId];
  const key = { userId, exhibitionId };
  const receipt = { exhibitionId, title: show.title };
  if (input.action === "watch") {
    const interested = eq(state.status, "interested");
    if (input.interested) {
      const [saved] = await db
        .insert(state)
        .values({ ...key, status: "interested" })
        .onConflictDoUpdate({
          target,
          set: { status: "interested" },
          setWhere: interested,
        })
        .returning({ id: state.exhibitionId });
      if (!saved) throw new TRPCError({ code: "CONFLICT" });
    } else {
      await db
        .delete(state)
        .where(
          and(
            eq(state.userId, userId),
            eq(state.exhibitionId, exhibitionId),
            interested,
          ),
        );
    }
    return { ...receipt, interested: input.interested };
  }
  const { visitedOn, rating, note } = input;
  if (
    visitedOn < show.start ||
    visitedOn > today ||
    (show.end && visitedOn > show.end)
  )
    throw new TRPCError({ code: "BAD_REQUEST" });
  await addVisit(db, userId, exhibitionId, visitedOn, {
    rating,
    note,
    replaceNote: note !== undefined,
  });
  const [[saved], visits] = await Promise.all([
    db
      .select({ rating: state.rating })
      .from(state)
      .where(
        and(eq(state.userId, userId), eq(state.exhibitionId, exhibitionId)),
      ),
    loadExhibitionVisits(db, userId, exhibitionId),
  ]);
  return {
    ...receipt,
    visitedOn,
    noteSaved: note !== undefined,
    rating: saved?.rating ?? null,
    visits: visits.map((visit) => visit.visitedOn),
  };
}
