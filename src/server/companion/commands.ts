import { STARS } from "~/domain/visit-rating";
import { z } from "zod";
import { daysBetween } from "~/domain/dates";

const id = z.number().int().positive().safe();
const offset = z.number().int().min(0).max(100000).default(0);
const day = z.string().date();
const rating = z.enum(STARS);
export const command = z
  .discriminatedUnion("action", [
    z.object({ action: z.literal("exhibition"), exhibitionId: id }).strict(),
    z.object({ action: z.literal("profile") }).strict(),
    z
      .object({
        action: z.literal("museums"),
        query: z.string().trim().min(1).max(100),
        offset,
      })
      .strict(),
    z.object({ action: z.literal("recommendations") }).strict(),
    z.object({ action: z.literal("history"), offset }).strict(),
    z.object({ action: z.literal("watchlist"), offset }).strict(),
    z
      .object({
        action: z.literal("discover"),
        from: day,
        to: day,
        query: z.string().trim().max(100).default(""),
        offset,
      })
      .strict(),
    z.object({ action: z.literal("museum"), museumId: id, offset }).strict(),
    z
      .object({
        action: z.literal("visit"),
        exhibitionId: id,
        visitedOn: day,
        rating: rating.optional(),
        note: z.string().max(500).trim().min(1).optional(),
      })
      .strict(),
    z
      .object({
        action: z.literal("watch"),
        exhibitionId: id,
        interested: z.boolean(),
      })
      .strict(),
    z
      .object({
        action: z.literal("follow"),
        museumId: id,
        following: z.boolean(),
      })
      .strict(),
    z
      .object({
        action: z.literal("interest"),
        categoryId: id,
        weight: z.union([
          z.literal(-1),
          z.literal(0),
          z.literal(1),
          z.literal(2),
        ]),
      })
      .strict(),
  ])
  .refine(
    (input) =>
      input.action !== "discover" ||
      (input.from <= input.to && daysBetween(input.from, input.to) < 7),
  );
export type Command = z.infer<typeof command>;
const writes: Record<Command["action"], boolean> = {
  profile: false,
  museums: false,
  museum: false,
  recommendations: false,
  exhibition: false,
  discover: false,
  history: false,
  watchlist: false,
  visit: true,
  watch: true,
  follow: true,
  interest: true,
};
export function isWrite(input: Command) {
  return writes[input.action];
}
