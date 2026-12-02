-- The DWTS season has ended. Mark every DWTS league inactive so the
-- picks-due reminder cron (which only checks dueDay, with no concept of
-- "season over") stops emailing members to submit picks that no longer
-- exist. isActive doesn't hide the league or its rankings from anyone —
-- it's purely an admin-facing status flag until now.
UPDATE "League" SET "isActive" = false WHERE "tag" = 'DWTS' AND "deletedAt" IS NULL;
