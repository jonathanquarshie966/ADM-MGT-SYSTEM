import { Router, type IRouter } from "express";
import { db, accommodationRequestsTable, applicantsTable } from "@workspace/db";
import { eq, ilike, and } from "drizzle-orm";
import { requireAuth, requireAdmin, requireAccommodation } from "../middlewares/auth";
import { logAudit, actorName } from "../lib/audit";

const router: IRouter = Router();

function safeReq(r: typeof accommodationRequestsTable.$inferSelect) {
  return {
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

// POST /accommodation — applicant submits their request
router.post("/accommodation", requireAuth, async (req, res): Promise<void> => {
  if (req.user?.role !== "applicant") {
    res.status(403).json({ error: "Only applicants can submit accommodation requests" });
    return;
  }

  // Resolve applicant record from username (MOH PIN)
  const [applicant] = await db
    .select()
    .from(applicantsTable)
    .where(eq(applicantsTable.mohPin, req.user.username))
    .limit(1);

  if (!applicant) {
    res.status(404).json({ error: "Applicant record not found" });
    return;
  }

  const { district, arrivalDate, specialRequirements } = req.body as {
    district?: string;
    arrivalDate?: string;
    specialRequirements?: string;
  };

  // Upsert — one request per applicant
  const [existing] = await db
    .select({ id: accommodationRequestsTable.id })
    .from(accommodationRequestsTable)
    .where(eq(accommodationRequestsTable.applicantId, applicant.id))
    .limit(1);

  const values = {
    applicantId:  applicant.id,
    mohPin:       applicant.mohPin,
    serialNumber: applicant.serialNumber ?? null,
    name:         `${applicant.surname}, ${applicant.firstName}`,
    programme:    applicant.programme,
    gender:       applicant.gender,
    phoneNumber:  applicant.phoneNumber ?? null,
    region:       applicant.region ?? null,
    district:     district ?? null,
    aptitudeTestDate: null as string | null,
    interviewDate: applicant.interviewDate ?? null,
    arrivalDate:  arrivalDate ?? null,
    specialRequirements: specialRequirements ?? null,
  };

  let requestId: number;
  if (existing) {
    await db
      .update(accommodationRequestsTable)
      .set(values)
      .where(eq(accommodationRequestsTable.id, existing.id));
    requestId = existing.id;
    await logAudit("UPDATE_ACCOMMODATION", actorName(req.user), `Updated accommodation request for ${applicant.mohPin}`, "accommodation", requestId);
  } else {
    const [inserted] = await db.insert(accommodationRequestsTable).values(values).returning();
    requestId = inserted.id;
    await logAudit("CREATE_ACCOMMODATION", actorName(req.user), `New accommodation request from ${applicant.mohPin}`, "accommodation", requestId);
  }

  const [request] = await db
    .select()
    .from(accommodationRequestsTable)
    .where(eq(accommodationRequestsTable.id, requestId));

  res.status(201).json(safeReq(request));
});

// DELETE /accommodation/my — applicant cancels their request
router.delete("/accommodation/my", requireAuth, async (req, res): Promise<void> => {
  if (req.user?.role !== "applicant") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const [applicant] = await db
    .select({ id: applicantsTable.id })
    .from(applicantsTable)
    .where(eq(applicantsTable.mohPin, req.user.username))
    .limit(1);

  if (!applicant) { res.status(404).json({ error: "Not found" }); return; }

  await db.delete(accommodationRequestsTable).where(eq(accommodationRequestsTable.applicantId, applicant.id));
  await logAudit("CANCEL_ACCOMMODATION", actorName(req.user), `Cancelled accommodation request for ${req.user.username}`, "accommodation");
  res.json({ success: true });
});

// GET /accommodation/my — applicant checks their own request
router.get("/accommodation/my", requireAuth, async (req, res): Promise<void> => {
  if (req.user?.role !== "applicant") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const [applicant] = await db
    .select({ id: applicantsTable.id })
    .from(applicantsTable)
    .where(eq(applicantsTable.mohPin, req.user.username))
    .limit(1);

  if (!applicant) { res.json(null); return; }

  const [request] = await db
    .select()
    .from(accommodationRequestsTable)
    .where(eq(accommodationRequestsTable.applicantId, applicant.id));

  res.json(request ? safeReq(request) : null);
});

// GET /accommodation — admin OR accommodation role lists all requests
router.get("/accommodation", requireAuth, requireAccommodation, async (req, res): Promise<void> => {
  const { search, programme, gender, interviewDate } = req.query as Record<string, string>;

  let query = db.select().from(accommodationRequestsTable).$dynamic();
  const conditions = [];

  if (search) conditions.push(ilike(accommodationRequestsTable.name, `%${search}%`));
  if (programme) conditions.push(eq(accommodationRequestsTable.programme, programme));
  if (gender) conditions.push(eq(accommodationRequestsTable.gender, gender));
  if (interviewDate) conditions.push(eq(accommodationRequestsTable.interviewDate, interviewDate));

  if (conditions.length) query = query.where(and(...conditions));

  const rows = await query.orderBy(accommodationRequestsTable.createdAt);
  res.json(rows.map(safeReq));
});

// GET /accommodation/summary — admin OR accommodation role
router.get("/accommodation/summary", requireAuth, requireAccommodation, async (req, res): Promise<void> => {
  const rows = await db.select().from(accommodationRequestsTable);
  const total = rows.length;
  const male = rows.filter(r => r.gender === "Male").length;
  const female = rows.filter(r => r.gender === "Female").length;

  const byProgramme: Record<string, number> = {};
  const byDate: Record<string, number> = {};
  for (const r of rows) {
    byProgramme[r.programme] = (byProgramme[r.programme] ?? 0) + 1;
    const d = r.interviewDate ?? "TBA";
    byDate[d] = (byDate[d] ?? 0) + 1;
  }

  res.json({ total, male, female, byProgramme, byDate });
});

// DELETE /accommodation/:id — admin only
router.delete("/accommodation/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [existing] = await db.select({ id: accommodationRequestsTable.id }).from(accommodationRequestsTable).where(eq(accommodationRequestsTable.id, id)).limit(1);
  if (!existing) { res.status(404).json({ error: "Request not found" }); return; }

  await db.delete(accommodationRequestsTable).where(eq(accommodationRequestsTable.id, id));
  await logAudit("DELETE_ACCOMMODATION", actorName(req.user), `Admin deleted accommodation request id ${id}`, "accommodation", id);
  res.json({ success: true });
});

// PATCH /accommodation/:id — admin OR accommodation role updates hostel allocation
router.patch("/accommodation/:id", requireAuth, requireAccommodation, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [existing] = await db
    .select()
    .from(accommodationRequestsTable)
    .where(eq(accommodationRequestsTable.id, id))
    .limit(1);

  if (!existing) { res.status(404).json({ error: "Request not found" }); return; }

  const { hostelName, block, roomNumber, bedNumber, allocationStatus } = req.body as {
    hostelName?: string; block?: string; roomNumber?: string; bedNumber?: string;
    allocationStatus?: "pending" | "approved" | "allocated" | "declined";
  };

  const updates: Partial<typeof accommodationRequestsTable.$inferInsert> = {};
  if (hostelName !== undefined) updates.hostelName = hostelName;
  if (block !== undefined) updates.block = block;
  if (roomNumber !== undefined) updates.roomNumber = roomNumber;
  if (bedNumber !== undefined) updates.bedNumber = bedNumber;
  if (allocationStatus !== undefined) updates.allocationStatus = allocationStatus;

  const [updated] = await db
    .update(accommodationRequestsTable)
    .set(updates)
    .where(eq(accommodationRequestsTable.id, id))
    .returning();

  await logAudit("UPDATE_ACCOMMODATION_ADMIN", actorName(req.user), `Updated accommodation id ${id}: status=${allocationStatus ?? "unchanged"}`, "accommodation", id);
  res.json(safeReq(updated));
});

export default router;
