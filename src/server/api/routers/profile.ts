import { eq } from "drizzle-orm";
import { z } from "zod";

import {
  EXHIBITION_FORMATS,
  MAX_KEYWORDS,
  MAX_KEYWORD_LENGTH,
  uniqueKeywords,
} from "~/domain/exhibition-formats";
import { protectedProcedure, createTRPCRouter } from "~/server/api/trpc";
import { createCalendarToken } from "~/server/calendar";
import {
  calendarFeeds,
  userInterests,
  userRegions,
  users,
} from "~/server/db/schema";

export const profileRouter = createTRPCRouter({
  getCalendarFeed: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    await ctx.db
      .insert(calendarFeeds)
      .values({ userId, token: createCalendarToken() })
      .onConflictDoNothing();
    const [feed] = await ctx.db
      .select({ token: calendarFeeds.token })
      .from(calendarFeeds)
      .where(eq(calendarFeeds.userId, userId))
      .limit(1);
    return { token: feed!.token };
  }),
  getExistingCalendarFeed: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const [feed] = await ctx.db
      .select({ token: calendarFeeds.token })
      .from(calendarFeeds)
      .where(eq(calendarFeeds.userId, userId))
      .limit(1);
    return { token: feed?.token ?? null };
  }),
  rotateCalendarFeed: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const token = createCalendarToken();
    await ctx.db
      .insert(calendarFeeds)
      .values({ userId, token })
      .onConflictDoUpdate({
        target: calendarFeeds.userId,
        set: { token, createdAt: new Date() },
      });
    return { token };
  }),
  get: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const [regions, interests, [user]] = await Promise.all([
      ctx.db
        .select({ region: userRegions.region })
        .from(userRegions)
        .where(eq(userRegions.userId, userId)),
      ctx.db
        .select({
          categoryId: userInterests.categoryId,
          weight: userInterests.weight,
        })
        .from(userInterests)
        .where(eq(userInterests.userId, userId)),
      ctx.db
        .select({
          formats: users.preferredFormats,
          keywords: users.preferredKeywords,
        })
        .from(users)
        .where(eq(users.id, userId)),
    ]);
    return {
      formats: user?.formats ?? [],
      keywords: user?.keywords ?? [],
      regions: regions.map((row) => row.region),
      interests,
    };
  }),
  updateDiscovery: protectedProcedure
    .input(
      z.object({
        keywords: z
          .array(
            z
              .string()
              .trim()
              .min(1)
              .max(MAX_KEYWORD_LENGTH)
              .regex(/[\p{L}\p{N}]/u),
          )
          .max(MAX_KEYWORDS),
        formats: z
          .array(z.enum(EXHIBITION_FORMATS))
          .max(EXHIBITION_FORMATS.length),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const formats = [...new Set(input.formats)];
      const keywords = uniqueKeywords(input.keywords);
      await ctx.db
        .update(users)
        .set({
          preferredKeywords: keywords.length ? keywords : null,
          preferredFormats: formats.length ? formats : null,
        })
        .where(eq(users.id, ctx.session.user.id));
      return { formats, keywords };
    }),
  updateRegions: protectedProcedure
    .input(z.object({ regions: z.array(z.string().min(1).max(100)).max(50) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await ctx.db.delete(userRegions).where(eq(userRegions.userId, userId));
      if (input.regions.length)
        await ctx.db
          .insert(userRegions)
          .values(
            [...new Set(input.regions)].map((region) => ({ userId, region })),
          );
      return { regions: [...new Set(input.regions)] };
    }),
  updateInterests: protectedProcedure
    .input(
      z.object({
        interests: z
          .array(
            z.object({
              categoryId: z.number().int().positive(),
              weight: z.union([z.literal(-1), z.literal(1), z.literal(2)]),
            }),
          )
          .max(80),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await ctx.db
        .delete(userInterests)
        .where(eq(userInterests.userId, userId));
      const interests = [
        ...new Map(
          input.interests.map((interest) => [interest.categoryId, interest]),
        ).values(),
      ];
      if (interests.length)
        await ctx.db
          .insert(userInterests)
          .values(interests.map((interest) => ({ ...interest, userId })));
      return { interests };
    }),
});
