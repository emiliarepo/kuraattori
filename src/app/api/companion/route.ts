import { getCloudflareContext } from "@opennextjs/cloudflare";
import { handleCompanion } from "~/server/companion/http";
import { getDb } from "~/server/db";

export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  return handleCompanion(
    request,
    (env as { COMPANION_ACCESS?: string }).COMPANION_ACCESS,
    getDb,
  );
}
