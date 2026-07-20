import { Router, type IRouter } from "express";
import { db, schedulesTable, applicantsTable } from "@workspace/db";
import { eq, count, isNull, inArray } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { logAudit, actorName } from "../lib/audit";

const router: IRouter = Router();

/** Build applicant count map for a list of schedules, split by type */
async function buildCountMap(schedules: (typeof schedulesTable.$inferSelect)[]) {
  const interviewIds = schedules.filter(s => s.type !== "aptitude").map(s => s.id);
  const aptitudeIds  = schedules.filter(s => s.type === "aptitude").map(s => s.id);

  const countMap = new Map<number, number>();

  if (interviewIds.length) {
    const rows = await db
      .select({ scheduleId: applicantsTable.scheduleId, count: count() })
      .from(applicantsTable)
      .where(inArray(applicantsTable.scheduleId, interviewIds))
      .groupBy(applicantsTable.scheduleId);
    rows.forEach(r => { if (r.scheduleId) countMap.set(r.scheduleId, Number(r.count)); });
  }

  if (aptitudeIds.length) {
    const rows = await db
      .select({ scheduleId: applicantsTable.aptitudeScheduleId, count: count() })
      .from(applicantsTable)
      .where(inArray(applicantsTable.aptitudeScheduleId, aptitudeIds))
      .groupBy(applicantsTable.aptitudeScheduleId);
    rows.forEach(r => { if (r.scheduleId) countMap.set(r.scheduleId, Number(r.count)); });
  }

  return countMap;
}

router.get("/schedules", requireAuth, async (req, res): Promise<void> => {
  const schedules = await db.select().from(schedulesTable).orderBy(schedulesTable.interviewDate);
  const countMap = await buildCountMap(schedules);

  res.json(
    schedules.map((s) => ({
      ...s,
      applicantCount: countMap.get(s.id) ?? 0,
      createdAt: s.createdAt.toISOString(),
    })),
  );
});

router.post("/schedules", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const body = req.body as {
    type?: string;
    name: string;
    interviewDate: string;
    venue: string;
    time: string;
    panel?: string;
    room?: string;
    batch?: string;
  };

  if (!body.name || !body.interviewDate || !body.venue || !body.time) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const [schedule] = await db.insert(schedulesTable).values({
    ...body,
    type: body.type === "aptitude" ? "aptitude" : "interview",
  }).returning();

  await logAudit(
    "CREATE_SCHEDULE",
    actorName(req.user),
    `Created ${schedule.type} schedule "${body.name}" for ${body.interviewDate}`,
    "schedule",
    schedule.id,
  );

  res.status(201).json({ ...schedule, applicantCount: 0, createdAt: schedule.createdAt.toISOString() });
});

router.get("/schedules/:id", requireAuth, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [schedule] = await db.select().from(schedulesTable).where(eq(schedulesTable.id, id));
  if (!schedule) { res.status(404).json({ error: "Schedule not found" }); return; }

  const isAptitude = schedule.type === "aptitude";
  const [countResult] = isAptitude
    ? await db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.aptitudeScheduleId, id))
    : await db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.scheduleId, id));

  res.json({ ...schedule, applicantCount: Number(countResult?.count ?? 0), createdAt: schedule.createdAt.toISOString() });
});

router.patch("/schedules/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [schedule] = await db
    .update(schedulesTable)
    .set(req.body as Partial<typeof schedulesTable.$inferInsert>)
    .where(eq(schedulesTable.id, id))
    .returning();

  if (!schedule) { res.status(404).json({ error: "Schedule not found" }); return; }

  await logAudit("UPDATE_SCHEDULE", actorName(req.user), `Updated schedule id ${id}`, "schedule", id);

  const isAptitude = schedule.type === "aptitude";
  const [countResult] = isAptitude
    ? await db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.aptitudeScheduleId, id))
    : await db.select({ count: count() }).from(applicantsTable).where(eq(applicantsTable.scheduleId, id));

  res.json({ ...schedule, applicantCount: Number(countResult?.count ?? 0), createdAt: schedule.createdAt.toISOString() });
});

// DELETE /schedules/assignments — clear all interview schedule assignments from applicants
// MUST be defined before DELETE /schedules/:id so Express doesn't match "assignments" as an id
router.delete("/schedules/assignments", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  await db
    .update(applicantsTable)
    .set({ scheduleId: null, interviewDate: null, assignedPanel: null });

  await logAudit(
    "CLEAR_ASSIGNMENTS",
    actorName(req.user),
    "Cleared all interview schedule assignments from applicants",
    "schedule",
    null,
  );

  res.json({ success: true, message: "All interview assignments cleared" });
});

router.delete("/schedules/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [schedule] = await db.delete(schedulesTable).where(eq(schedulesTable.id, id)).returning();
  if (!schedule) { res.status(404).json({ error: "Schedule not found" }); return; }

  await logAudit("DELETE_SCHEDULE", actorName(req.user), `Deleted schedule "${schedule.name}"`, "schedule", id);

  res.json({ success: true, message: "Schedule deleted" });
});

router.post("/schedules/:id/assign", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [schedule] = await db.select().from(schedulesTable).where(eq(schedulesTable.id, id));
  if (!schedule) { res.status(404).json({ error: "Schedule not found" }); return; }

  const { applicantIds, autoAssign } = req.body as { applicantIds: number[]; autoAssign?: boolean };
  const isAptitude = schedule.type === "aptitude";

  if (isAptitude) {
    // ── Aptitude schedule ──────────────────────────────────────────────────
    const fields = { aptitudeScheduleId: id, aptitudeDate: schedule.interviewDate };
    if (autoAssign) {
      await db
        .update(applicantsTable)
        .set(fields)
        .where(isNull(applicantsTable.aptitudeScheduleId));
    } else if (Array.isArray(applicantIds) && applicantIds.length > 0) {
      await db
        .update(applicantsTable)
        .set(fields)
        .where(inArray(applicantsTable.id, applicantIds));
    }
  } else {
    // ── Interview schedule ─────────────────────────────────────────────────
    const fields = { scheduleId: id, interviewDate: schedule.interviewDate };
    if (autoAssign) {
      await db
        .update(applicantsTable)
        .set(fields)
        .where(isNull(applicantsTable.scheduleId));
    } else if (Array.isArray(applicantIds) && applicantIds.length > 0) {
      await db
        .update(applicantsTable)
        .set(fields)
        .where(inArray(applicantsTable.id, applicantIds));
    }
  }

  await logAudit(
    "ASSIGN_SCHEDULE",
    actorName(req.user),
    `Assigned applicants to ${schedule.type} schedule "${schedule.name}"`,
    "schedule",
    id,
  );

  res.json({ success: true, message: "Applicants assigned" });
});

export default router;
