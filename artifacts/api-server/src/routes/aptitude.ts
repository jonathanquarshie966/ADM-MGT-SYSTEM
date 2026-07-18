import { Router, type IRouter } from "express";
import { db, aptitudeScoresTable, applicantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { logAudit, actorName } from "../lib/audit";

const router: IRouter = Router();

router.get("/aptitude/bulk-upload", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  // placeholder GET for openapi route order - real endpoint is POST
  res.status(405).json({ error: "Method not allowed" });
});

router.post("/aptitude/bulk-upload", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { scores } = req.body as { scores: Array<{ mohPin: string; score: number }> };
  if (!Array.isArray(scores) || scores.length === 0) {
    res.status(400).json({ error: "No scores provided" });
    return;
  }

  let imported = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const row of scores) {
    if (!row.mohPin || row.score == null) {
      errors.push(`Missing mohPin or score in row`);
      skipped++;
      continue;
    }

    const [applicant] = await db
      .select({ id: applicantsTable.id })
      .from(applicantsTable)
      .where(eq(applicantsTable.mohPin, row.mohPin))
      .limit(1);

    if (!applicant) {
      errors.push(`Applicant with MOH PIN ${row.mohPin} not found`);
      skipped++;
      continue;
    }

    await db
      .insert(aptitudeScoresTable)
      .values({ applicantId: applicant.id, score: String(row.score) })
      .onConflictDoUpdate({ target: aptitudeScoresTable.applicantId, set: { score: String(row.score) } });

    imported++;
  }

  await logAudit("BULK_UPLOAD_APTITUDE", actorName(req.user), `Bulk uploaded aptitude scores: ${imported} updated, ${skipped} skipped`, "aptitude_score");

  res.json({ imported, skipped, errors });
});

router.get("/aptitude/:applicantId", requireAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.applicantId) ? req.params.applicantId[0] : req.params.applicantId;
  const applicantId = parseInt(rawId, 10);
  if (isNaN(applicantId)) {
    res.status(400).json({ error: "Invalid applicantId" });
    return;
  }

  const [score] = await db
    .select()
    .from(aptitudeScoresTable)
    .where(eq(aptitudeScoresTable.applicantId, applicantId));

  if (!score) {
    res.json({ applicantId, score: null, updatedAt: null });
    return;
  }

  res.json({ applicantId: score.applicantId, score: parseFloat(score.score), updatedAt: score.updatedAt.toISOString() });
});

router.put("/aptitude/:applicantId", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.applicantId) ? req.params.applicantId[0] : req.params.applicantId;
  const applicantId = parseInt(rawId, 10);
  if (isNaN(applicantId)) {
    res.status(400).json({ error: "Invalid applicantId" });
    return;
  }

  const { score } = req.body as { score: number };
  if (score == null || score < 0 || score > 50) {
    res.status(400).json({ error: "Score must be between 0 and 50" });
    return;
  }

  const [result] = await db
    .insert(aptitudeScoresTable)
    .values({ applicantId, score: String(score) })
    .onConflictDoUpdate({ target: aptitudeScoresTable.applicantId, set: { score: String(score) } })
    .returning();

  await logAudit("SET_APTITUDE_SCORE", actorName(req.user), `Set aptitude score ${score} for applicant id ${applicantId}`, "aptitude_score", applicantId);

  res.json({ applicantId: result.applicantId, score: parseFloat(result.score), updatedAt: result.updatedAt.toISOString() });
});

export default router;
