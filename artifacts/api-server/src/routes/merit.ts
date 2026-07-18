import { Router, type IRouter } from "express";
import { db, applicantsTable, aptitudeScoresTable, interviewScoresTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/merit", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { programme, gender, region } = req.query as Record<string, string>;

  const applicants = await db.select().from(applicantsTable);
  const aptitudeRows = await db.select().from(aptitudeScoresTable);
  const scoreRows = await db.select().from(interviewScoresTable);

  const aptitudeMap = new Map(aptitudeRows.map((r) => [r.applicantId, parseFloat(r.score)]));

  const interviewMap = new Map<number, number[]>();
  for (const s of scoreRows) {
    const interviewTotal =
      parseFloat(s.appearance) +
      parseFloat(s.communicationSkills) +
      parseFloat(s.professionalAttitude) +
      parseFloat(s.knowledgeCriticalThinking) +
      parseFloat(s.generalPerformance);
    const arr = interviewMap.get(s.applicantId) ?? [];
    arr.push(interviewTotal);
    interviewMap.set(s.applicantId, arr);
  }

  let results = applicants.map((a) => {
    const aptitudeScore = aptitudeMap.get(a.id) ?? null;
    const interviewScores = interviewMap.get(a.id) ?? [];
    const avgInterview = interviewScores.length > 0
      ? interviewScores.reduce((sum, s) => sum + s, 0) / interviewScores.length
      : null;

    let finalScore = 0;
    if (aptitudeScore !== null && avgInterview !== null) {
      finalScore = (aptitudeScore + avgInterview) / 2;
    } else if (aptitudeScore !== null) {
      finalScore = aptitudeScore;
    } else if (avgInterview !== null) {
      finalScore = avgInterview;
    }

    return {
      applicantId: a.id,
      mohPin: a.mohPin,
      surname: a.surname,
      firstName: a.firstName,
      programme: a.programme,
      gender: a.gender,
      region: a.region ?? null,
      aptitudeScore,
      averageInterviewScore: avgInterview !== null ? Math.round(avgInterview * 100) / 100 : null,
      finalScore: Math.round(finalScore * 100) / 100,
      status: a.status,
    };
  });

  // Apply filters
  if (programme) results = results.filter((r) => r.programme === programme);
  if (gender) results = results.filter((r) => r.gender === gender);
  if (region) results = results.filter((r) => r.region === region);

  // Sort by finalScore descending and assign rank
  results.sort((a, b) => b.finalScore - a.finalScore);
  const ranked = results.map((r, i) => ({ rank: i + 1, ...r }));

  res.json(ranked);
});

export default router;
