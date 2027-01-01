"use server";

import { revalidatePath } from "next/cache";
import { todayInHelsinki } from "~/domain/dates";
import { auth } from "~/server/auth";
import { getDb } from "~/server/db";
import { command } from "~/server/companion/commands";
import { saveExhibition } from "~/server/companion/write";

export async function recordVisit(_: string, form: FormData) {
  const session = await auth();
  const parsed = command.safeParse({
    action: "visit",
    exhibitionId: Number(form.get("id")),
    visitedOn: form.get("date"),
    rating: form.get("rating") === "" ? undefined : form.get("rating"),
  });
  if (!session?.user.id || !parsed.success || parsed.data.action !== "visit")
    return "error";
  try {
    await saveExhibition(
      await getDb(),
      session.user.id,
      parsed.data,
      todayInHelsinki(),
    );
  } catch {
    return "error";
  }
  revalidatePath("/companion");
  return parsed.data.visitedOn;
}
