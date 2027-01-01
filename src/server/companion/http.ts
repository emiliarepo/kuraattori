import { timingSafeEqual } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "~/server/db";
import { users } from "~/server/db/schema";
import { todayInHelsinki } from "~/domain/dates";
import { command, isWrite } from "./commands";
import { companion } from "./service";

const access = z
  .object({
    userId: z.string().min(1),
    key: z.string().regex(/^[a-f0-9]{64}$/),
    write: z.boolean().default(false),
    expires: z.string().date().optional(),
  })
  .strict();

function reply(status: number, body: unknown) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function handleCompanion(
  request: Request,
  secret: string | undefined,
  getDb: () => Promise<Db>,
) {
  let config;
  try {
    config = access.parse(JSON.parse(secret ?? ""));
  } catch {
    return reply(404, { error: "disabled" });
  }
  const key = request.headers
    .get("authorization")
    ?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (
    !key ||
    !timingSafeEqual(Buffer.from(key), Buffer.from(config.key)) ||
    (config.expires !== undefined && config.expires <= todayInHelsinki())
  ) {
    return reply(401, { error: "unauthorized" });
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply(415, { error: "json_required" });
  const parsed = command.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(400, { error: "invalid_command" });
  if (isWrite(parsed.data) && !config.write)
    return reply(403, { error: "read_only" });
  try {
    const db = await getDb();
    const [owner] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, config.userId));
    if (!owner) return reply(401, { error: "unauthorized" });
    return reply(200, {
      today: todayInHelsinki(),
      result: await companion(db, owner.id, parsed.data),
    });
  } catch (error) {
    if (error instanceof TRPCError) {
      if (error.code === "NOT_FOUND") return reply(404, { error: "not_found" });
      if (error.code === "CONFLICT")
        return reply(409, { error: "existing_status_or_visit_date" });
      if (error.code === "BAD_REQUEST")
        return reply(400, { error: "invalid_date" });
    }
    return reply(500, { error: "unavailable" });
  }
}
