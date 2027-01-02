import { STARS } from "~/domain/visit-rating";
import { and, count, eq, ne, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { todayInHelsinki } from "~/domain/dates";
import { isVisitDateAllowed, VISIT_NOTE_MAX_LENGTH } from "~/domain/visits";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import type { Db } from "~/server/db";
import {
  exhibitions,
  userExhibitionVisits as visits,
  userExhibitions,
} from "~/server/db/schema";
import {
  addVisit,
  loadExhibitionVisits,
  visitColumns,
  visitsOf,
} from "~/server/visits";

const status = z.enum(["interested", "visited", "hidden"]);
const exhibitionId = z.number().int().positive();
const visitId = z.number().int().positive();
const visitInput = z.object({
  exhibitionId,
  visitedOn: z.string().date(),
  note: z.string().max(VISIT_NOTE_MAX_LENGTH),
});

async function startDateOf(db: Db, id: number) {
  const [exhibition] = await db
    .select({ startDate: exhibitions.startDate })
    .from(exhibitions)
    .where(eq(exhibitions.id, id))
    .limit(1);
  if (!exhibition) throw new TRPCError({ code: "NOT_FOUND" });
  return exhibition.startDate;
}

async function assertVisitDate(db: Db, id: number, visitedOn: string) {
  if (
    !isVisitDateAllowed(visitedOn, await startDateOf(db, id), todayInHelsinki())
  )
    throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid visit date" });
}

export const userExhibitionRouter = createTRPCRouter({
  setStatus: protectedProcedure
    .input(
      z.object({
        exhibitionId,
        status: status.nullable(),
        expected: status.nullable(),
        expectedVisitIds: z.array(visitId).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const today = todayInHelsinki();
      const startDate = await startDateOf(ctx.db, input.exhibitionId);
      if (input.status === "visited" && startDate > today)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Exhibition has not started",
        });
      const state = and(
        eq(userExhibitions.userId, userId),
        eq(userExhibitions.exhibitionId, input.exhibitionId),
      );
      const [prior] = await ctx.db
        .select({ status: userExhibitions.status })
        .from(userExhibitions)
        .where(state);
      const current = prior?.status ?? null;
      if (current !== input.status) {
        const ids =
          current === "visited"
            ? (
                await loadExhibitionVisits(ctx.db, userId, input.exhibitionId)
              ).map((visit) => visit.id)
            : [];
        if (
          current !== input.expected ||
          ids.length !== (input.expectedVisitIds?.length ?? 0) ||
          ids.some((id, i) => id !== input.expectedVisitIds?.[i])
        )
          throw new TRPCError({
            code: "CONFLICT",
            message: "Status changed elsewhere",
          });
        const clearVisits = ctx.db
          .delete(visits)
          .where(visitsOf(userId, input.exhibitionId));
        if (input.status === null)
          await ctx.db.batch([
            clearVisits,
            ctx.db.delete(userExhibitions).where(state),
          ]);
        else {
          const setState = ctx.db
            .insert(userExhibitions)
            .values({
              userId,
              exhibitionId: input.exhibitionId,
              status: input.status,
            })
            .onConflictDoUpdate({
              target: [userExhibitions.userId, userExhibitions.exhibitionId],
              set: {
                status: input.status,
                rating: null,
                updatedAt: new Date(),
              },
            });
          await ctx.db.batch(
            input.status === "visited"
              ? [
                  setState,
                  ctx.db
                    .insert(visits)
                    .values({
                      userId,
                      exhibitionId: input.exhibitionId,
                      visitedOn: today,
                    })
                    .onConflictDoNothing(),
                ]
              : [clearVisits, setState],
          );
        }
      }
      return {
        status: input.status,
        visits: await loadExhibitionVisits(ctx.db, userId, input.exhibitionId),
      };
    }),
  /** Adds another day; a day already recorded with the same note is a successful retry. */
  addVisit: protectedProcedure
    .input(visitInput)
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await assertVisitDate(ctx.db, input.exhibitionId, input.visitedOn);
      await addVisit(ctx.db, userId, input.exhibitionId, input.visitedOn, {
        note: input.note.trim() || null,
      });
      return {
        visits: await loadExhibitionVisits(ctx.db, userId, input.exhibitionId),
      };
    }),
  updateVisit: protectedProcedure
    .input(visitInput.extend({ visitId }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await assertVisitDate(ctx.db, input.exhibitionId, input.visitedOn);
      const [sameDay] = await ctx.db
        .select({ id: visits.id })
        .from(visits)
        .where(
          and(
            visitsOf(userId, input.exhibitionId),
            eq(visits.visitedOn, input.visitedOn),
            ne(visits.id, input.visitId),
          ),
        );
      if (sameDay)
        throw new TRPCError({
          code: "CONFLICT",
          message: "A visit is already recorded on that day",
        });
      const [updated] = await ctx.db
        .update(visits)
        .set({
          visitedOn: input.visitedOn,
          note: input.note.trim() || null,
          updatedAt: new Date(),
        })
        .where(
          and(
            visitsOf(userId, input.exhibitionId),
            eq(visits.id, input.visitId),
          ),
        )
        .returning(visitColumns);
      if (!updated) throw new TRPCError({ code: "NOT_FOUND" });
      return {
        visits: await loadExhibitionVisits(ctx.db, userId, input.exhibitionId),
      };
    }),
  /** Never removes the last visit: clearing Käyty is the status control's job. Removing one already gone succeeds. */
  removeVisit: protectedProcedure
    .input(z.object({ exhibitionId, visitId }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const visit = and(
        visitsOf(userId, input.exhibitionId),
        eq(visits.id, input.visitId),
      );
      const visitCount = ctx.db
        .select({ count: count() })
        .from(visits)
        .where(visitsOf(userId, input.exhibitionId));
      const [removed] = await ctx.db
        .delete(visits)
        .where(and(visit, sql`(${visitCount}) > 1`))
        .returning({ id: visits.id });
      if (!removed) {
        const [kept] = await ctx.db
          .select({ id: visits.id })
          .from(visits)
          .where(visit);
        if (kept)
          throw new TRPCError({
            code: "CONFLICT",
            message: "The last visit goes with the status",
          });
      }
      return {
        visits: await loadExhibitionVisits(ctx.db, userId, input.exhibitionId),
      };
    }),
  setRating: protectedProcedure
    .input(
      z.object({
        exhibitionId,
        rating: z.enum(STARS).nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(userExhibitions)
        .set({ rating: input.rating, updatedAt: new Date() })
        .where(
          and(
            eq(userExhibitions.userId, ctx.session.user.id),
            eq(userExhibitions.exhibitionId, input.exhibitionId),
            eq(userExhibitions.status, "visited"),
          ),
        );
      return { rating: input.rating };
    }),
});
