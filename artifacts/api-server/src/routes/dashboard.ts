import { Router, type IRouter } from "express";
import { db, applicantsTable, interviewScoresTable, aptitudeScoresTable, smsLogsTable } from "@workspace/db";
import { eq, count, sql } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/dashboard/stats", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const [
    totalResult,
    pendingResult,
    interviewedResult,
    shortlistedResult,
    verifiedResult,
    tempAdmissionResult,
    smsSentResult,
  ] = await Promise.all([
    db.select({ count: count() }).from(applicantsTable),
    db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.status, "Invited for Interview")),
    db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.status, "Interview Completed")),
    db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.status, "Shortlisted")),
    db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.status, "Verified")),
    db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.status, "Temporary Admission")),
    db.select({ count: count() }).from(smsLogsTable).where(eq(smsLogsTable.status, "sent")),
  ]);

  res.json({
    totalApplicants: Number(totalResult[0]?.count ?? 0),
    pendingInterviews: Number(pendingResult[0]?.count ?? 0),
    interviewed: Number(interviewedResult[0]?.count ?? 0),
    shortlisted: Number(shortlistedResult[0]?.count ?? 0),
    verified: Number(verifiedResult[0]?.count ?? 0),
    temporaryAdmission: Number(tempAdmissionResult[0]?.count ?? 0),
    smsSent: Number(smsSentResult[0]?.count ?? 0),
  });
});

router.get("/dashboard/programme-distribution", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const rows = await db
    .select({ programme: applicantsTable.programme, count: count() })
    .from(applicantsTable)
    .groupBy(applicantsTable.programme)
    .orderBy(applicantsTable.programme);

  res.json(rows.map((r) => ({ programme: r.programme, count: Number(r.count) })));
});

router.get("/dashboard/gender-distribution", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const rows = await db
    .select({ gender: applicantsTable.gender, count: count() })
    .from(applicantsTable)
    .groupBy(applicantsTable.gender);

  res.json(rows.map((r) => ({ gender: r.gender, count: Number(r.count) })));
});

router.get("/dashboard/daily-progress", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  // Count applicants by interviewDate: interviewed (score exists) vs total scheduled
  const rows = await db
    .select({
      date: applicantsTable.interviewDate,
      scheduled: count(),
    })
    .from(applicantsTable)
    .where(sql`${applicantsTable.interviewDate} IS NOT NULL`)
    .groupBy(applicantsTable.interviewDate)
    .orderBy(applicantsTable.interviewDate);

  // interviewed = Interview Completed per date
  const interviewedRows = await db
    .select({
      date: applicantsTable.interviewDate,
      interviewed: count(),
    })
    .from(applicantsTable)
    .where(sql`${applicantsTable.interviewDate} IS NOT NULL AND ${applicantsTable.status} = 'Interview Completed'`)
    .groupBy(applicantsTable.interviewDate);

  const interviewedMap = new Map(interviewedRows.map((r) => [r.date, Number(r.interviewed)]));

  res.json(
    rows.map((r) => ({
      date: r.date ?? "",
      scheduled: Number(r.scheduled),
      interviewed: interviewedMap.get(r.date ?? "") ?? 0,
    })),
  );
});

router.get("/dashboard/merit-distribution", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  // Compute final scores and bucket them into ranges
  const aptitudeRows = await db.select().from(aptitudeScoresTable);
  const scoreRows = await db.select().from(interviewScoresTable);

  const aptitudeMap = new Map(aptitudeRows.map((r) => [r.applicantId, parseFloat(r.score)]));
  const interviewMap = new Map<number, number[]>();
  for (const s of scoreRows) {
    const total = parseFloat(s.appearance) + parseFloat(s.communicationSkills) + parseFloat(s.professionalAttitude) + parseFloat(s.knowledgeCriticalThinking) + parseFloat(s.generalPerformance);
    const arr = interviewMap.get(s.applicantId) ?? [];
    arr.push(total);
    interviewMap.set(s.applicantId, arr);
  }

  const buckets: Record<string, number> = {
    "0–50": 0,
    "51–60": 0,
    "61–70": 0,
    "71–80": 0,
    "81–90": 0,
    "91–100": 0,
  };

  for (const [applicantId, interviewScores] of interviewMap.entries()) {
    const avgInterview = interviewScores.reduce((a, b) => a + b, 0) / interviewScores.length;
    const aptitude = aptitudeMap.get(applicantId) ?? 0;
    const finalScore = (aptitude + avgInterview) / 2;

    if (finalScore <= 50) buckets["0–50"]++;
    else if (finalScore <= 60) buckets["51–60"]++;
    else if (finalScore <= 70) buckets["61–70"]++;
    else if (finalScore <= 80) buckets["71–80"]++;
    else if (finalScore <= 90) buckets["81–90"]++;
    else buckets["91–100"]++;
  }

  res.json(Object.entries(buckets).map(([range, count]) => ({ range, count })));
});

export default router;
