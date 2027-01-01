CREATE TABLE `kuraattori_user_exhibition_visit` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`userId` text(255) NOT NULL,
	`exhibitionId` integer NOT NULL,
	`visitedOn` text NOT NULL,
	`note` text,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	`updatedAt` integer,
	FOREIGN KEY (`userId`) REFERENCES `kuraattori_user`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`exhibitionId`) REFERENCES `kuraattori_exhibition`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_exhibition_visit_day_idx` ON `kuraattori_user_exhibition_visit` (`userId`,`exhibitionId`,`visitedOn`);--> statement-breakpoint
-- Every visited row becomes one visit on its Helsinki day (EU summer time: last
-- Sunday of March to last Sunday of October, 01:00 UTC). Rows from before visit
-- dates were recorded fall back to when the status was set.
INSERT INTO `kuraattori_user_exhibition_visit` (`userId`, `exhibitionId`, `visitedOn`, `note`)
SELECT `userId`, `exhibitionId`, date(`at`, 'unixepoch', CASE
    WHEN `at` >= unixepoch(date(`at`, 'unixepoch', 'start of year', '+2 months', '+24 days', 'weekday 0')) + 3600
      AND `at` < unixepoch(date(`at`, 'unixepoch', 'start of year', '+9 months', '+24 days', 'weekday 0')) + 3600
    THEN '+3 hours' ELSE '+2 hours' END), `note`
FROM (
  SELECT `userId`, `exhibitionId`, `note`, coalesce(`visitedAt`, `updatedAt`, `createdAt`) AS `at`
  FROM `kuraattori_user_exhibition`
  WHERE `status` = 'visited'
);
--> statement-breakpoint
-- CI migrates before switching Workers. The outgoing Worker writes dates at noon UTC.
CREATE TRIGGER legacy_visit_insert AFTER INSERT ON kuraattori_user_exhibition
WHEN NEW.status = 'visited' AND NEW.visitedAt IS NOT NULL
BEGIN
  INSERT INTO kuraattori_user_exhibition_visit (userId, exhibitionId, visitedOn, note)
  VALUES (NEW.userId, NEW.exhibitionId, date(NEW.visitedAt, 'unixepoch'), NEW.note);
END;
--> statement-breakpoint
CREATE TRIGGER legacy_visit_update AFTER UPDATE OF visitedAt, note ON kuraattori_user_exhibition
WHEN NEW.status = 'visited' AND NEW.visitedAt IS NOT NULL
BEGIN
  UPDATE kuraattori_user_exhibition_visit
  SET visitedOn = date(NEW.visitedAt, 'unixepoch'), note = NEW.note
  WHERE userId = NEW.userId AND exhibitionId = NEW.exhibitionId AND updatedAt IS NULL
    AND (SELECT count(*) FROM kuraattori_user_exhibition_visit WHERE userId = NEW.userId AND exhibitionId = NEW.exhibitionId) = 1;
  INSERT INTO kuraattori_user_exhibition_visit (userId, exhibitionId, visitedOn, note)
  SELECT NEW.userId, NEW.exhibitionId, date(NEW.visitedAt, 'unixepoch'), NEW.note
  WHERE NOT EXISTS (SELECT 1 FROM kuraattori_user_exhibition_visit WHERE userId = NEW.userId AND exhibitionId = NEW.exhibitionId);
END;
--> statement-breakpoint
CREATE TRIGGER legacy_visit_clear AFTER UPDATE OF status ON kuraattori_user_exhibition
WHEN OLD.status = 'visited' AND NEW.status <> 'visited'
BEGIN
  DELETE FROM kuraattori_user_exhibition_visit WHERE userId = NEW.userId AND exhibitionId = NEW.exhibitionId;
END;
--> statement-breakpoint
CREATE TRIGGER legacy_visit_delete AFTER DELETE ON kuraattori_user_exhibition
WHEN OLD.status = 'visited'
BEGIN
  DELETE FROM kuraattori_user_exhibition_visit WHERE userId = OLD.userId AND exhibitionId = OLD.exhibitionId;
END;
--> statement-breakpoint
CREATE TRIGGER forget_legacy_visit_on_update AFTER UPDATE ON kuraattori_user_exhibition_visit
WHEN NEW.updatedAt IS NOT NULL
BEGIN
  UPDATE kuraattori_user_exhibition SET visitedAt = NULL, note = NULL
  WHERE userId = OLD.userId AND exhibitionId = OLD.exhibitionId AND (visitedAt IS NOT NULL OR note IS NOT NULL);
END;
--> statement-breakpoint
CREATE TRIGGER forget_legacy_visit_on_delete AFTER DELETE ON kuraattori_user_exhibition_visit
BEGIN
  UPDATE kuraattori_user_exhibition SET visitedAt = NULL, note = NULL
  WHERE userId = OLD.userId AND exhibitionId = OLD.exhibitionId AND (visitedAt IS NOT NULL OR note IS NOT NULL);
END;
