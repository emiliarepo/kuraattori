import { eq } from "drizzle-orm";

import { type Db } from "~/server/db";
import {
  accounts,
  calendarFeeds,
  pushSent,
  pushSubscriptions,
  savedTrips,
  sessions,
  userExhibitionVisits,
  userExhibitions,
  userFollowedMuseums,
  userInterests,
  userRegions,
  users,
  verificationTokens,
} from "~/server/db/schema";

export async function exportUserData(db: Db, userId: string) {
  const [
    [user],
    linkedAccounts,
    interests,
    regions,
    followedMuseums,
    exhibitions,
    visits,
    [calendarFeed],
    trips,
    subscriptions,
    notified,
  ] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        image: users.image,
        locale: users.locale,
        preferredFormats: users.preferredFormats,
        preferredKeywords: users.preferredKeywords,
      })
      .from(users)
      .where(eq(users.id, userId)),
    db
      .select({
        provider: accounts.provider,
        providerAccountId: accounts.providerAccountId,
      })
      .from(accounts)
      .where(eq(accounts.userId, userId)),
    db
      .select({
        categoryId: userInterests.categoryId,
        weight: userInterests.weight,
      })
      .from(userInterests)
      .where(eq(userInterests.userId, userId)),
    db
      .select({ region: userRegions.region })
      .from(userRegions)
      .where(eq(userRegions.userId, userId)),
    db
      .select({ museumId: userFollowedMuseums.museumId })
      .from(userFollowedMuseums)
      .where(eq(userFollowedMuseums.userId, userId)),
    db
      .select({
        exhibitionId: userExhibitions.exhibitionId,
        status: userExhibitions.status,
        rating: userExhibitions.rating,
        createdAt: userExhibitions.createdAt,
        updatedAt: userExhibitions.updatedAt,
      })
      .from(userExhibitions)
      .where(eq(userExhibitions.userId, userId)),
    db
      .select({
        exhibitionId: userExhibitionVisits.exhibitionId,
        visitedOn: userExhibitionVisits.visitedOn,
        note: userExhibitionVisits.note,
        createdAt: userExhibitionVisits.createdAt,
        updatedAt: userExhibitionVisits.updatedAt,
      })
      .from(userExhibitionVisits)
      .where(eq(userExhibitionVisits.userId, userId))
      .orderBy(userExhibitionVisits.visitedOn, userExhibitionVisits.id),
    db
      .select({
        token: calendarFeeds.token,
        createdAt: calendarFeeds.createdAt,
      })
      .from(calendarFeeds)
      .where(eq(calendarFeeds.userId, userId)),
    db
      .select({
        place: savedTrips.place,
        fromDate: savedTrips.fromDate,
        toDate: savedTrips.toDate,
        exhibitionIds: savedTrips.exhibitionIds,
        days: savedTrips.days,
        createdAt: savedTrips.createdAt,
        updatedAt: savedTrips.updatedAt,
      })
      .from(savedTrips)
      .where(eq(savedTrips.userId, userId)),
    db
      .select({
        endpoint: pushSubscriptions.endpoint,
        createdAt: pushSubscriptions.createdAt,
      })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId)),
    db
      .select({
        exhibitionId: pushSent.exhibitionId,
        sentOn: pushSent.sentOn,
      })
      .from(pushSent)
      .where(eq(pushSent.userId, userId)),
  ]);

  return {
    user: user ?? null,
    accounts: linkedAccounts,
    interests,
    regions: regions.map((row) => row.region),
    followedMuseums: followedMuseums.map((row) => row.museumId),
    exhibitions,
    visits,
    calendarFeed: calendarFeed ?? null,
    savedTrips: trips,
    pushSubscriptions: subscriptions,
    pushNotificationsSent: notified,
  };
}

export async function deleteUserData(db: Db, userId: string) {
  const [user] = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, userId));
  if (!user) return;

  await db.batch([
    db.delete(accounts).where(eq(accounts.userId, userId)),
    db.delete(sessions).where(eq(sessions.userId, userId)),
    db
      .delete(verificationTokens)
      .where(eq(verificationTokens.identifier, user.email)),
    db.delete(userInterests).where(eq(userInterests.userId, userId)),
    db.delete(userRegions).where(eq(userRegions.userId, userId)),
    db
      .delete(userFollowedMuseums)
      .where(eq(userFollowedMuseums.userId, userId)),
    db
      .delete(userExhibitionVisits)
      .where(eq(userExhibitionVisits.userId, userId)),
    db.delete(userExhibitions).where(eq(userExhibitions.userId, userId)),
    db.delete(calendarFeeds).where(eq(calendarFeeds.userId, userId)),
    db.delete(savedTrips).where(eq(savedTrips.userId, userId)),
    db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, userId)),
    db.delete(pushSent).where(eq(pushSent.userId, userId)),
    db.delete(users).where(eq(users.id, userId)),
  ]);
}
