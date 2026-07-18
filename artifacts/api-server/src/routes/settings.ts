import { Router, type IRouter } from "express";
import { db, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { logAudit, actorName } from "../lib/audit";

const router: IRouter = Router();

const APTITUDE_KEYS = [
  "aptitude_test_date",
  "aptitude_test_time",
  "aptitude_test_venue",
  "aptitude_test_reporting_time",
  "aptitude_test_instructions",
  "interview_reporting_time",
  "interview_instructions",
];

async function getSetting(key: string): Promise<string | null> {
  const [row] = await db.select().from(settingsTable).where(eq(settingsTable.key, key)).limit(1);
  return row?.value ?? null;
}

async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(settingsTable)
    .values({ key, value })
    .onConflictDoUpdate({ target: settingsTable.key, set: { value } });
}

// GET /settings/aptitude — get all aptitude/interview global settings
router.get("/settings/aptitude", requireAuth, async (req, res): Promise<void> => {
  const entries = await Promise.all(APTITUDE_KEYS.map(async (k) => [k, await getSetting(k)]));
  const obj: Record<string, string | null> = Object.fromEntries(entries);
  res.json({
    aptitudeTestDate:         obj["aptitude_test_date"],
    aptitudeTestTime:         obj["aptitude_test_time"],
    aptitudeTestVenue:        obj["aptitude_test_venue"],
    aptitudeTestReportingTime: obj["aptitude_test_reporting_time"],
    aptitudeTestInstructions:  obj["aptitude_test_instructions"],
    interviewReportingTime:    obj["interview_reporting_time"],
    interviewInstructions:     obj["interview_instructions"],
  });
});

// PUT /settings/aptitude — admin updates aptitude/interview settings
router.put("/settings/aptitude", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const {
    aptitudeTestDate, aptitudeTestTime, aptitudeTestVenue,
    aptitudeTestReportingTime, aptitudeTestInstructions,
    interviewReportingTime, interviewInstructions,
  } = req.body as Record<string, string | undefined>;

  const map: Record<string, string | undefined> = {
    "aptitude_test_date":           aptitudeTestDate,
    "aptitude_test_time":           aptitudeTestTime,
    "aptitude_test_venue":          aptitudeTestVenue,
    "aptitude_test_reporting_time": aptitudeTestReportingTime,
    "aptitude_test_instructions":   aptitudeTestInstructions,
    "interview_reporting_time":     interviewReportingTime,
    "interview_instructions":       interviewInstructions,
  };

  await Promise.all(
    Object.entries(map)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => setSetting(k, v!))
  );

  await logAudit("UPDATE_SETTINGS", actorName(req.user), "Updated aptitude/interview schedule settings", "settings");

  // Return updated
  const entries = await Promise.all(APTITUDE_KEYS.map(async (k) => [k, await getSetting(k)]));
  const obj: Record<string, string | null> = Object.fromEntries(entries);
  res.json({
    aptitudeTestDate:         obj["aptitude_test_date"],
    aptitudeTestTime:         obj["aptitude_test_time"],
    aptitudeTestVenue:        obj["aptitude_test_venue"],
    aptitudeTestReportingTime: obj["aptitude_test_reporting_time"],
    aptitudeTestInstructions:  obj["aptitude_test_instructions"],
    interviewReportingTime:    obj["interview_reporting_time"],
    interviewInstructions:     obj["interview_instructions"],
  });
});

export default router;
