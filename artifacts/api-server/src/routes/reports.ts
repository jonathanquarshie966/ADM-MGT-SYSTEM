import { Router, type IRouter } from "express";
import { db, applicantsTable, aptitudeScoresTable, interviewScoresTable } from "@workspace/db";
import { eq, count, sql } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/reports/summary", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const [
    totalResult,
    interviewedResult,
    shortlistedResult,
    verifiedResult,
    tempAdmissionResult,
    pendingResult,
  ] = await Promise.all([
    db.select({ count: count() }).from(applicantsTable),
    db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.status, "Interview Completed")),
    db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.status, "Shortlisted")),
    db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.status, "Verified")),
    db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.status, "Temporary Admission")),
    db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.status, "Invited for Interview")),
  ]);

  const programmeStats = await db
    .select({ programme: applicantsTable.programme, count: count() })
    .from(applicantsTable)
    .groupBy(applicantsTable.programme);

  const genderStats = await db
    .select({ gender: applicantsTable.gender, count: count() })
    .from(applicantsTable)
    .groupBy(applicantsTable.gender);

  // Average scores
  const aptitudeRows = await db.select().from(aptitudeScoresTable);
  const scoreRows = await db.select().from(interviewScoresTable);

  const avgAptitude = aptitudeRows.length > 0
    ? aptitudeRows.reduce((sum, r) => sum + parseFloat(r.score), 0) / aptitudeRows.length
    : null;

  const interviewTotals = scoreRows.map((s) =>
    parseFloat(s.appearance) +
    parseFloat(s.communicationSkills) +
    parseFloat(s.professionalAttitude) +
    parseFloat(s.knowledgeCriticalThinking) +
    parseFloat(s.generalPerformance)
  );

  const avgInterview = interviewTotals.length > 0
    ? interviewTotals.reduce((a, b) => a + b, 0) / interviewTotals.length
    : null;

  const avgOverall = avgAptitude !== null && avgInterview !== null
    ? (avgAptitude + avgInterview) / 2
    : null;

  res.json({
    interviewAttendance: {
      scheduled: Number(totalResult[0]?.count ?? 0),
      attended: Number(interviewedResult[0]?.count ?? 0),
      absent: Number(pendingResult[0]?.count ?? 0),
    },
    programmeStats: programmeStats.map((r) => ({ programme: r.programme, count: Number(r.count) })),
    genderStats: genderStats.map((r) => ({ gender: r.gender, count: Number(r.count) })),
    averageScores: {
      aptitude: avgAptitude !== null ? Math.round(avgAptitude * 100) / 100 : null,
      interview: avgInterview !== null ? Math.round(avgInterview * 100) / 100 : null,
      overall: avgOverall !== null ? Math.round(avgOverall * 100) / 100 : null,
    },
    topCandidates: Number(shortlistedResult[0]?.count ?? 0),
    pendingInterviews: Number(pendingResult[0]?.count ?? 0),
    temporaryAdmissions: Number(tempAdmissionResult[0]?.count ?? 0),
  });
});

export default router;
