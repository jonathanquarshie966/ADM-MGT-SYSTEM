import { Router, type IRouter } from "express";
import { db, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { logAudit, actorName } from "../lib/audit";

const router: IRouter = Router();

const APTITUDE_KEYS: string[] = [
  "counselling_time",
  "aptitude_reporting_time",
  "aptitude_test_time",
  "aptitude_test_venue",
  "aptitude_test_instructions",
  "interview_reporting_time",
  "interview_venue",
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

const DEFAULTS: Record<string, string> = {
  counselling_time:        "1:00 PM",
  aptitude_reporting_time: "2:00 PM",
  aptitude_test_venue:     "College ICT Lab",
  interview_venue:         "College of Nursing and Midwifery, Tanoso – Ahafo Region",
  interview_reporting_time: "6:30 AM",
};

function buildResponse(obj: Record<string, string | null>) {
  const get = (k: string) => obj[k] ?? DEFAULTS[k] ?? null;
  return {
    counsellingTime:           get("counselling_time"),
    aptitudeReportingTime:     get("aptitude_reporting_time"),
    aptitudeTestTime:          get("aptitude_test_time"),
    aptitudeTestVenue:         get("aptitude_test_venue"),
    aptitudeTestInstructions:  get("aptitude_test_instructions"),
    interviewReportingTime:    get("interview_reporting_time"),
    interviewVenue:            get("interview_venue"),
    interviewInstructions:     get("interview_instructions"),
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
    counsellingTime,
    aptitudeReportingTime,
    aptitudeTestTime, aptitudeTestVenue, aptitudeTestInstructions,
    interviewReportingTime, interviewVenue, interviewInstructions,
  } = req.body as Record<string, string | undefined>;

  const map: Record<string, string | undefined> = {
    "counselling_time":          counsellingTime,
    "aptitude_reporting_time":   aptitudeReportingTime,
    "aptitude_test_time":        aptitudeTestTime,
    "aptitude_test_venue":       aptitudeTestVenue,
    "aptitude_test_instructions": aptitudeTestInstructions,
    "interview_reporting_time":  interviewReportingTime,
    "interview_venue":           interviewVenue,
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
