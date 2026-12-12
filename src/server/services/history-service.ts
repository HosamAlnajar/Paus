import "server-only";
import { db } from "../db";
import { AppError } from "../errors";

/** Last `take` episodes for a child in the family, newest first. */
export async function listRecentEpisodes(familyId: string, childId: string, take = 20) {
  const own = await db.child.findFirst({ where: { id: childId, familyId }, select: { id: true } });
  if (!own) throw new AppError("not_found");
  return db.episode.findMany({
    where: { childId },
    orderBy: { startedAt: "desc" },
    take,
    include: { tasks: { orderBy: { sortOrder: "asc" } } },
  });
}
