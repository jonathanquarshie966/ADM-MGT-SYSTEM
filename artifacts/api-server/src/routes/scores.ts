import { Router, type IRouter } from "express";
import { db, interviewScoresTable, aptitudeScoresTable, applicantsTable, settingsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireAdmin, requireInterviewer } from "../middlewares/auth";
import { logAudit, actorName } from "../lib/audit";

const router: IRouter = Router();

const LOCK_KEY = "scores_locked";

async function isScoresLocked(): Promise<boolean> {
  const [setting] = await db.select().from(settingsTable).where(eq(settingsTable.key, LOCK_KEY));
  return setting?.value === "true";
}

router.get("/scores/lock-status", requireAuth, async (req, res): Promise<void> => {
  const [setting] = await db.select().from(settingsTable).where(eq(settingsTable.key, LOCK_KEY));
  const locked = setting?.value === "true";

  const [lockedAtSetting] = await db.select().from(settingsTable).where(eq(settingsTable.key, "scores_locked_at"));
  const [lockedBySetting] = await db.select().from(settingsTable).where(eq(settingsTable.key, "scores_locked_by"));

  res.json({
    locked,
    lockedAt: lockedAtSetting?.value ?? null,
    lockedBy: lockedBySetting?.value ?? null,
  });
});

router.post("/scores/lock", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { locked } = req.body as { locked?: boolean };
  const shouldLock = locked !== false; // default to locking if not specified

  await db
    .insert(settingsTable)
    .values({ key: LOCK_KEY, value: shouldLock ? "true" : "false" })
    .onConflictDoUpdate({ target: settingsTable.key, set: { value: shouldLock ? "true" : "false" } });

  if (shouldLock) {
    const now = new Date().toISOString();
    await db
      .insert(settingsTable)
      .values({ key: "scores_locked_at", value: now })
      .onConflictDoUpdate({ target: settingsTable.key, set: { value: now } });

    await db
      .insert(settingsTable)
      .values({ key: "scores_locked_by", value: req.user!.name })
      .onConflictDoUpdate({ target: settingsTable.key, set: { value: req.user!.name } });
  }

  const action = shouldLock ? "LOCK_SCORES" : "UNLOCK_SCORES";
  const message = shouldLock ? "Interview scores locked by administrator" : "Interview scores unlocked by administrator";
  await logAudit(action, actorName(req.user), message, "scores");

  res.json({ success: true, message: shouldLock ? "Scores locked successfully" : "Scores unlocked successfully" });
});

// Map interviewer role → assigned panel label
const ROLE_TO_PANEL: Record<string, string> = {
  interviewer_a: "Panel A",
  interviewer_b: "Panel B",
  interviewer_c: "Panel C",
};

router.get("/scores/my-applicants", requireAuth, requireInterviewer, async (req, res): Promise<void> => {
  const interviewer = req.user!;
  const myPanel = ROLE_TO_PANEL[interviewer.role];

  // Only applicants assigned to THIS interviewer's panel
  const applicants = await db
    .select({
      id: applicantsTable.id,
      mohPin: applicantsTable.mohPin,
      surname: applicantsTable.surname,
      firstName: applicantsTable.firstName,
      programme: applicantsTable.programme,
      interviewDate: applicantsTable.interviewDate,
      interviewGroup: applicantsTable.interviewGroup,
      assignedPanel: applicantsTable.assignedPanel,
    })
    .from(applicantsTable)
    .where(eq(applicantsTable.assignedPanel, myPanel));

  // Find which ones this interviewer has already scored
  const scoredRows = await db
    .select({ applicantId: interviewScoresTable.applicantId })
    .from(interviewScoresTable)
    .where(eq(interviewScoresTable.interviewerId, interviewer.id));

  const scoredSet = new Set(scoredRows.map((r) => r.applicantId));

  res.json(
    applicants.map((a) => ({
      ...a,
      hasScore: scoredSet.has(a.id),
    })),
  );
});

router.get("/scores/all-summary", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const applicants = await db
    .select({
      id: applicantsTable.id,
      surname: applicantsTable.surname,
      firstName: applicantsTable.firstName,
      mohPin: applicantsTable.mohPin,
      programme: applicantsTable.programme,
    })
    .from(applicantsTable);

  const allScores = await db
    .select({
      applicantId: interviewScoresTable.applicantId,
      appearance: interviewScoresTable.appearance,
      communicationSkills: interviewScoresTable.communicationSkills,
      professionalAttitude: interviewScoresTable.professionalAttitude,
      knowledgeCriticalThinking: interviewScoresTable.knowledgeCriticalThinking,
      generalPerformance: interviewScoresTable.generalPerformance,
      role: usersTable.role,
    })
    .from(interviewScoresTable)
    .leftJoin(usersTable, eq(interviewScoresTable.interviewerId, usersTable.id));

  type PanelEntry = { panelA: number | null; panelB: number | null; panelC: number | null };
  const scoreMap = new Map<number, PanelEntry>();

  for (const row of allScores) {
    if (!scoreMap.has(row.applicantId)) {
      scoreMap.set(row.applicantId, { panelA: null, panelB: null, panelC: null });
    }
    const entry = scoreMap.get(row.applicantId)!;
    const total =
      parseFloat(row.appearance) +
      parseFloat(row.communicationSkills) +
      parseFloat(row.professionalAttitude) +
      parseFloat(row.knowledgeCriticalThinking) +
      parseFloat(row.generalPerformance);
    const rounded = Math.round(total * 100) / 100;
    if (row.role === "interviewer_a") entry.panelA = rounded;
    else if (row.role === "interviewer_b") entry.panelB = rounded;
    else if (row.role === "interviewer_c") entry.panelC = rounded;
  }

  const result = applicants.map((a) => {
    const scores = scoreMap.get(a.id) ?? { panelA: null, panelB: null, panelC: null };
    const panels = [scores.panelA, scores.panelB, scores.panelC].filter((s): s is number => s !== null);
    const avgInterview =
      panels.length > 0
        ? Math.round((panels.reduce((sum, s) => sum + s, 0) / panels.length) * 100) / 100
        : null;
    return {
      applicantId: a.id,
      name: `${a.surname}, ${a.firstName}`,
      mohPin: a.mohPin,
      programme: a.programme,
      panelA: scores.panelA,
      panelB: scores.panelB,
      panelC: scores.panelC,
      avgInterview,
    };
  });

  res.json(result);
});

router.get("/scores/:applicantId", requireAuth, requireInterviewer, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.applicantId) ? req.params.applicantId[0] : req.params.applicantId;
  const applicantId = parseInt(rawId, 10);
  if (isNaN(applicantId)) {
    res.status(400).json({ error: "Invalid applicantId" });
    return;
  }

  const interviewer = req.user!;
  const myPanel = ROLE_TO_PANEL[interviewer.role];

  // Enforce panel access — interviewer can only score their panel's applicants
  const [applicant] = await db
    .select({ assignedPanel: applicantsTable.assignedPanel })
    .from(applicantsTable)
    .where(eq(applicantsTable.id, applicantId))
    .limit(1);

  if (!applicant || applicant.assignedPanel !== myPanel) {
    res.status(403).json({ error: "This applicant is not assigned to your panel" });
    return;
  }

  const [score] = await db
    .select()
    .from(interviewScoresTable)
    .where(and(eq(interviewScoresTable.applicantId, applicantId), eq(interviewScoresTable.interviewerId, interviewer.id)));

  if (!score) {
    res.json({
      applicantId,
      interviewerId: interviewer.id,
      appearance: 0,
      communicationSkills: 0,
      professionalAttitude: 0,
      knowledgeCriticalThinking: 0,
      generalPerformance: 0,
      total: 0,
      locked: await isScoresLocked(),
      updatedAt: null,
    });
    return;
  }

  const total =
    parseFloat(score.appearance) +
    parseFloat(score.communicationSkills) +
    parseFloat(score.professionalAttitude) +
    parseFloat(score.knowledgeCriticalThinking) +
    parseFloat(score.generalPerformance);

  res.json({
    applicantId: score.applicantId,
    interviewerId: score.interviewerId,
    appearance: parseFloat(score.appearance),
    communicationSkills: parseFloat(score.communicationSkills),
    professionalAttitude: parseFloat(score.professionalAttitude),
    knowledgeCriticalThinking: parseFloat(score.knowledgeCriticalThinking),
    generalPerformance: parseFloat(score.generalPerformance),
    total,
    locked: await isScoresLocked(),
    updatedAt: score.updatedAt.toISOString(),
  });
});

router.put("/scores/:applicantId", requireAuth, requireInterviewer, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.applicantId) ? req.params.applicantId[0] : req.params.applicantId;
  const applicantId = parseInt(rawId, 10);
  if (isNaN(applicantId)) {
    res.status(400).json({ error: "Invalid applicantId" });
    return;
  }

  const locked = await isScoresLocked();
  if (locked) {
    res.status(403).json({ error: "Scores are locked and cannot be edited" });
    return;
  }

  const interviewer = req.user!;
  const myPanel = ROLE_TO_PANEL[interviewer.role];

  // Enforce panel access
  const [applicant] = await db
    .select({ assignedPanel: applicantsTable.assignedPanel })
    .from(applicantsTable)
    .where(eq(applicantsTable.id, applicantId))
    .limit(1);

  if (!applicant || applicant.assignedPanel !== myPanel) {
    res.status(403).json({ error: "This applicant is not assigned to your panel" });
    return;
  }
  const { appearance, communicationSkills, professionalAttitude, knowledgeCriticalThinking, generalPerformance } = req.body as Record<string, number>;

  const values = {
    applicantId,
    interviewerId: interviewer.id,
    appearance: String(appearance ?? 0),
    communicationSkills: String(communicationSkills ?? 0),
    professionalAttitude: String(professionalAttitude ?? 0),
    knowledgeCriticalThinking: String(knowledgeCriticalThinking ?? 0),
    generalPerformance: String(generalPerformance ?? 0),
  };

  const [score] = await db
    .insert(interviewScoresTable)
    .values(values)
    .onConflictDoUpdate({
      target: [interviewScoresTable.applicantId, interviewScoresTable.interviewerId],
      set: {
        appearance: values.appearance,
        communicationSkills: values.communicationSkills,
        professionalAttitude: values.professionalAttitude,
        knowledgeCriticalThinking: values.knowledgeCriticalThinking,
        generalPerformance: values.generalPerformance,
      },
    })
    .returning();

  await logAudit("SUBMIT_SCORE", actorName(req.user), `${interviewer.name} submitted score for applicant id ${applicantId}`, "interview_score", applicantId);

  const total =
    parseFloat(score.appearance) +
    parseFloat(score.communicationSkills) +
    parseFloat(score.professionalAttitude) +
    parseFloat(score.knowledgeCriticalThinking) +
    parseFloat(score.generalPerformance);

  res.json({
    applicantId: score.applicantId,
    interviewerId: score.interviewerId,
    appearance: parseFloat(score.appearance),
    communicationSkills: parseFloat(score.communicationSkills),
    professionalAttitude: parseFloat(score.professionalAttitude),
    knowledgeCriticalThinking: parseFloat(score.knowledgeCriticalThinking),
    generalPerformance: parseFloat(score.generalPerformance),
    total,
    locked: false,
    updatedAt: score.updatedAt.toISOString(),
  });
});

router.get("/scores/admin/:applicantId", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.applicantId) ? req.params.applicantId[0] : req.params.applicantId;
  const applicantId = parseInt(rawId, 10);
  if (isNaN(applicantId)) {
    res.status(400).json({ error: "Invalid applicantId" });
    return;
  }

  const [aptitudeRow] = await db
    .select()
    .from(aptitudeScoresTable)
    .where(eq(aptitudeScoresTable.applicantId, applicantId));

  const interviewRows = await db
    .select({ s: interviewScoresTable, u: usersTable })
    .from(interviewScoresTable)
    .leftJoin(usersTable, eq(interviewScoresTable.interviewerId, usersTable.id))
    .where(eq(interviewScoresTable.applicantId, applicantId));

  const aptitudeScore = aptitudeRow ? parseFloat(aptitudeRow.score) : null;

  const scores = interviewRows.map((row) => {
    const s = row.s;
    const interviewTotal =
      parseFloat(s.appearance) +
      parseFloat(s.communicationSkills) +
      parseFloat(s.professionalAttitude) +
      parseFloat(s.knowledgeCriticalThinking) +
      parseFloat(s.generalPerformance);
    const grandTotal = (aptitudeScore ?? 0) + interviewTotal;

    return {
      interviewerRole: row.u?.role ?? `interviewer_${s.interviewerId}`,
      total: Math.round(interviewTotal * 100) / 100,
      grandTotal: Math.round(grandTotal * 100) / 100,
    };
  });

  let averageTotal: number | null = null;
  if (scores.length > 0 && aptitudeScore !== null) {
    const avgGrand = scores.reduce((sum, s) => sum + s.grandTotal, 0) / scores.length;
    averageTotal = Math.round(avgGrand * 100) / 100;
  }

  res.json({ applicantId, aptitudeScore, scores, averageTotal });
});

export default router;
