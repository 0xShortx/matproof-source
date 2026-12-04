-- Custom automation schedules (2026-05-05).
-- Lets users set per-automation scheduleFrequency on BrowserAutomation,
-- EvidenceAutomation, and per-task on Task.integrationScheduleFrequency.
-- The Trigger.dev scheduler gates per-row execution via isDueToday() and
-- writes lastRunAt on success.
--
-- Pre-flight verified before applying: BrowserAutomation has 0 rows on
-- prod, so the destructive `DROP COLUMN schedule` loses no customer data.
-- EvidenceAutomation has 0 rows. Task rows get the default 'daily' value.

-- Drop the legacy cron-string column. No rows = no data lost.
ALTER TABLE "BrowserAutomation" DROP COLUMN "schedule",
ADD COLUMN     "lastRunAt" TIMESTAMP(3),
ADD COLUMN     "scheduleFrequency" "TaskFrequency" NOT NULL DEFAULT 'daily';

ALTER TABLE "EvidenceAutomation" ADD COLUMN     "lastRunAt" TIMESTAMP(3),
ADD COLUMN     "scheduleFrequency" "TaskFrequency" NOT NULL DEFAULT 'daily';

ALTER TABLE "Task" ADD COLUMN     "integrationLastRunAt" TIMESTAMP(3),
ADD COLUMN     "integrationScheduleFrequency" "TaskFrequency" NOT NULL DEFAULT 'daily';
