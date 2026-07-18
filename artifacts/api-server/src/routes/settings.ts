import { Router, type IRouter } from "express";
import { db, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { logAudit, actorName } from "../lib/audit";

const router: IRouter = Router();

const APTITUDE_KEYS = [
  "interview_date",
  "aptitude_test_time",
  "aptitude_test_venue",
  "aptitude_test_instructions",
  "interview_reporting_time",
  "interview_instructions",
];

/** Returns "YYYY-MM-DD" for the day before the given ISO date string, or null.
 *  Uses pure local arithmetic to avoid UTC offset shifting the result. */
function dayBefore(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3) return null;
  const [y, m, d] = parts;
  const prev = new Date(y, m - 1, d - 1);           // local, month 0-indexed
  const yy = prev.getFullYear();
  const mm = String(prev.getMonth() + 1).padStart(2, "0");
  const dd = String(prev.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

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

function buildResponse(obj: Record<string, string | null>) {
  const interviewDate = obj["interview_date"];
  return {
    interviewDate,
    aptitudeTestDate:        dayBefore(interviewDate),   // always interview − 1
    aptitudeTestReportingTime: "2:00 PM",                // hardcoded
    aptitudeTestTime:          obj["aptitude_test_time"],
    aptitudeTestVenue:         obj["aptitude_test_venue"],
    aptitudeTestInstructions:  obj["aptitude_test_instructions"],
    interviewReportingTime:    obj["interview_reporting_time"],
    interviewInstructions:     obj["interview_instructions"],
  };
}

// GET /settings/aptitude — get all aptitude/interview global settings
router.get("/settings/aptitude", requireAuth, async (req, res): Promise<void> => {
  const entries = await Promise.all(APTITUDE_KEYS.map(async (k) => [k, await getSetting(k)]));
  const obj: Record<string, string | null> = Object.fromEntries(entries);
  res.json(buildResponse(obj));
});

// PUT /settings/aptitude — admin updates aptitude/interview settings
router.put("/settings/aptitude", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const {
    interviewDate,
    aptitudeTestTime, aptitudeTestVenue, aptitudeTestInstructions,
    interviewReportingTime, interviewInstructions,
  } = req.body as Record<string, string | undefined>;

  const map: Record<string, string | undefined> = {
    "interview_date":            interviewDate,
    "aptitude_test_time":        aptitudeTestTime,
    "aptitude_test_venue":       aptitudeTestVenue,
    "aptitude_test_instructions": aptitudeTestInstructions,
    "interview_reporting_time":  interviewReportingTime,
    "interview_instructions":    interviewInstructions,
  };

  await Promise.all(
    Object.entries(map)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => setSetting(k, v!))
  );

  await logAudit("UPDATE_SETTINGS", actorName(req.user), "Updated aptitude/interview schedule settings", "settings");

  const entries = await Promise.all(APTITUDE_KEYS.map(async (k) => [k, await getSetting(k)]));
  const obj: Record<string, string | null> = Object.fromEntries(entries);
  res.json(buildResponse(obj));
});

export default router;
