import { Router, type IRouter } from "express";
import { db, applicantsTable } from "@workspace/db";
import { eq, ilike, and, or, sql, asc, desc, count, inArray } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { logAudit, actorName } from "../lib/audit";

const router: IRouter = Router();

router.get("/applicants", requireAuth, async (req, res): Promise<void> => {
  const {
    page = "1",
    limit = "20",
    search,
    programme,
    gender,
    status,
    interviewDate,
    interviewGroup,
    sortBy = "surname",
    sortDir = "asc",
  } = req.query as Record<string, string>;

  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const offset = (pageNum - 1) * limitNum;

  const conditions: ReturnType<typeof eq>[] = [];

  if (search) {
    conditions.push(
      or(
        ilike(applicantsTable.surname, `%${search}%`),
        ilike(applicantsTable.firstName, `%${search}%`),
        ilike(applicantsTable.mohPin, `%${search}%`),
        ilike(applicantsTable.serialNumber, `%${search}%`),
      ) as ReturnType<typeof eq>,
    );
  }
  if (programme) conditions.push(eq(applicantsTable.programme, programme));
  if (gender) conditions.push(eq(applicantsTable.gender, gender as "Male" | "Female"));
  if (status) conditions.push(eq(applicantsTable.status, status as typeof applicantsTable.status._.data));
  if (interviewDate) conditions.push(eq(applicantsTable.interviewDate, interviewDate));
  if (interviewGroup) conditions.push(eq(applicantsTable.interviewGroup, interviewGroup));

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const allowedSortBy: Record<string, any> = {
    surname: applicantsTable.surname,
    firstName: applicantsTable.firstName,
    programme: applicantsTable.programme,
    status: applicantsTable.status,
    interviewDate: applicantsTable.interviewDate,
    createdAt: applicantsTable.createdAt,
  };

  const sortCol = allowedSortBy[sortBy] ?? applicantsTable.surname;
  const orderFn = sortDir === "desc" ? desc : asc;

  const [totalResult, data] = await Promise.all([
    db.select({ count: count() }).from(applicantsTable).where(where),
    db
      .select()
      .from(applicantsTable)
      .where(where)
      .orderBy(orderFn(sortCol))
      .limit(limitNum)
      .offset(offset),
  ]);

  const total = Number(totalResult[0]?.count ?? 0);

  res.json({
    data: data.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    })),
    total,
    page: pageNum,
    limit: limitNum,
  });
});

// ── Panel Assignment ─────────────────────────────────────────────────────────

// GET /applicants/panel-assignment — admin view with panel info
router.get("/applicants/panel-assignment", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { search, programme, interviewDate, assignedPanel } = req.query as Record<string, string>;

  let query = db.select({
    id: applicantsTable.id,
    mohPin: applicantsTable.mohPin,
    serialNumber: applicantsTable.serialNumber,
    surname: applicantsTable.surname,
    firstName: applicantsTable.firstName,
    programme: applicantsTable.programme,
    gender: applicantsTable.gender,
    interviewDate: applicantsTable.interviewDate,
    interviewGroup: applicantsTable.interviewGroup,
    assignedPanel: applicantsTable.assignedPanel,
    aptitudeDate: applicantsTable.aptitudeDate,
    aptitudeScheduleId: applicantsTable.aptitudeScheduleId,
    scheduleId: applicantsTable.scheduleId,
    status: applicantsTable.status,
  }).from(applicantsTable).$dynamic();

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(applicantsTable.surname, `%${search}%`),
        ilike(applicantsTable.firstName, `%${search}%`),
        ilike(applicantsTable.mohPin, `%${search}%`),
      ) as ReturnType<typeof eq>,
    );
  }
  if (programme) conditions.push(eq(applicantsTable.programme, programme));
  if (interviewDate) conditions.push(eq(applicantsTable.interviewDate, interviewDate));
  if (assignedPanel === "unassigned") {
    conditions.push(sql`${applicantsTable.assignedPanel} IS NULL`);
  } else if (assignedPanel) {
    conditions.push(eq(applicantsTable.assignedPanel, assignedPanel));
  }

  if (conditions.length) query = query.where(and(...conditions));

  const rows = await query.orderBy(asc(applicantsTable.surname));
  res.json(rows);
});

// PATCH /applicants/panel-assignment — bulk assign/reassign/unassign
router.patch("/applicants/panel-assignment", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { applicantIds, panel } = req.body as {
    applicantIds: number[];
    panel: string | null; // "Panel A" | "Panel B" | null (null = unassign)
  };

  if (!Array.isArray(applicantIds) || applicantIds.length === 0) {
    res.status(400).json({ error: "applicantIds must be a non-empty array" });
    return;
  }
  const validPanels = ["Panel A", "Panel B", null];
  if (!validPanels.includes(panel)) {
    res.status(400).json({ error: "panel must be 'Panel A', 'Panel B', or null" });
    return;
  }

  await db
    .update(applicantsTable)
    .set({ assignedPanel: panel })
    .where(sql`${applicantsTable.id} = ANY(ARRAY[${sql.join(applicantIds.map(id => sql`${id}`), sql`, `)}]::int[])`);

  const action = panel ? `Assigned ${applicantIds.length} applicant(s) to ${panel}` : `Unassigned ${applicantIds.length} applicant(s) from panel`;
  await logAudit("ASSIGN_PANEL", actorName(req.user), action, "applicant");

  res.json({ updated: applicantIds.length, panel });
});

// ─────────────────────────────────────────────────────────────────────────────

router.post("/applicants", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const body = req.body as {
    mohPin: string;
    serialNumber: string;
    surname: string;
    firstName: string;
    otherNames?: string;
    gender: "Male" | "Female";
    programme: string;
    phoneNumber?: string;
    email?: string;
    region?: string;
    district?: string;
    // Extended MOH fields
    applicationType?: string;
    aggregateGrade?: number;
    waecResults?: string;
    ghanaCard?: string;
    dateOfBirth?: string;
    birthPlace?: string;
    nationality?: string;
    languages?: string;
    medicalCondition?: string;
    residentialAddress?: string;
    city?: string;
    digitalAddress?: string;
    guardianName?: string;
    guardianPhone?: string;
  };

  if (!body.mohPin || !body.serialNumber || !body.surname || !body.firstName || !body.programme || !body.gender) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const [applicant] = await db.insert(applicantsTable).values(body).returning();

  await logAudit("CREATE_APPLICANT", actorName(req.user), `Created applicant ${body.surname} ${body.firstName} (MOH PIN: ${body.mohPin})`, "applicant", applicant.id);

  res.status(201).json({ ...applicant, createdAt: applicant.createdAt.toISOString() });
});

router.post("/applicants/import", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { applicants, upsert } = req.body as { applicants: Array<Record<string, string>>; upsert?: boolean };
  if (!Array.isArray(applicants) || applicants.length === 0) {
    res.status(400).json({ error: "No applicants provided" });
    return;
  }

  let imported = 0;
  let updated  = 0;
  let skipped  = 0;
  const errors: string[] = [];

  for (const a of applicants) {
    if (!a.mohPin || !a.serialNumber || !a.surname || !a.firstName || !a.programme || !a.gender) {
      errors.push(`Row missing required fields: ${JSON.stringify(a)}`);
      skipped++;
      continue;
    }
    // Check for existing record
    const [existing] = await db
      .select({ id: applicantsTable.id })
      .from(applicantsTable)
      .where(or(eq(applicantsTable.mohPin, a.mohPin), eq(applicantsTable.serialNumber, a.serialNumber)))
      .limit(1);

    if (existing) {
      if (!upsert) {
        skipped++;
        errors.push(`Duplicate MOH PIN or Serial Number: ${a.mohPin}`);
        continue;
      }
      // Upsert mode — update all fields on the existing record
      await db.update(applicantsTable).set({
        surname:           a.surname,
        firstName:         a.firstName,
        otherNames:        a.otherNames        || null,
        gender:            a.gender as "Male" | "Female",
        programme:         a.programme,
        phoneNumber:       a.phoneNumber       || null,
        email:             a.email             || null,
        region:            a.region            || null,
        district:          a.district          || null,
        applicationType:   a.applicationType   || null,
        aggregateGrade:    a.aggregateGrade    ? Number(a.aggregateGrade) : null,
        waecResults:       a.waecResults       || null,
        ghanaCard:         a.ghanaCard         || null,
        dateOfBirth:       a.dateOfBirth       || null,
        birthPlace:        a.birthPlace        || null,
        nationality:       a.nationality       || null,
        languages:         a.languages         || null,
        medicalCondition:  a.medicalCondition  || null,
        residentialAddress: a.residentialAddress || null,
        city:              a.city              || null,
        digitalAddress:    a.digitalAddress    || null,
        guardianName:      a.guardianName      || null,
        guardianPhone:     a.guardianPhone     || null,
      }).where(eq(applicantsTable.id, existing.id));
      updated++;
      continue;
    }

    await db.insert(applicantsTable).values({
      mohPin: a.mohPin,
      serialNumber: a.serialNumber,
      surname: a.surname,
      firstName: a.firstName,
      otherNames: a.otherNames || null,
      gender: a.gender as "Male" | "Female",
      programme: a.programme,
      phoneNumber: a.phoneNumber || null,
      email: a.email || null,
      region: a.region || null,
      district: a.district || null,
      applicationType: a.applicationType || null,
      aggregateGrade: a.aggregateGrade ? Number(a.aggregateGrade) : null,
      waecResults: a.waecResults || null,
      ghanaCard: a.ghanaCard || null,
      dateOfBirth: a.dateOfBirth || null,
      birthPlace: a.birthPlace || null,
      nationality: a.nationality || null,
      languages: a.languages || null,
      medicalCondition: a.medicalCondition || null,
      residentialAddress: a.residentialAddress || null,
      city: a.city || null,
      digitalAddress: a.digitalAddress || null,
      guardianName: a.guardianName || null,
      guardianPhone: a.guardianPhone || null,
    });
    imported++;
  }

  await logAudit("IMPORT_APPLICANTS", actorName(req.user), `Imported ${imported}, updated ${updated}, skipped ${skipped} applicants`, "applicant");

  res.json({ imported, updated, skipped, errors });
});

router.get("/applicants/me", requireAuth, async (req, res): Promise<void> => {
  const user = req.user!;
  if (user.role !== "applicant") {
    res.status(403).json({ error: "Only applicants can access this endpoint" });
    return;
  }
  const [applicant] = await db
    .select()
    .from(applicantsTable)
    .where(eq(applicantsTable.mohPin, user.username))
    .limit(1);
  if (!applicant) {
    res.status(404).json({ error: "Applicant profile not found" });
    return;
  }
  res.json({
    id: applicant.id,
    mohPin: applicant.mohPin,
    surname: applicant.surname,
    firstName: applicant.firstName,
    programme: applicant.programme,
    status: applicant.status,
    interviewDate: applicant.interviewDate ?? null,
    interviewGroup: applicant.interviewGroup ?? null,
    gender: applicant.gender ?? null,
    region: applicant.region ?? null,
  });
});

router.get("/applicants/:id", requireAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [applicant] = await db.select().from(applicantsTable).where(eq(applicantsTable.id, id));
  if (!applicant) {
    res.status(404).json({ error: "Applicant not found" });
    return;
  }

  res.json({ ...applicant, createdAt: applicant.createdAt.toISOString() });
});

router.patch("/applicants/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const body = req.body as Record<string, string>;
  const [applicant] = await db
    .update(applicantsTable)
    .set(body)
    .where(eq(applicantsTable.id, id))
    .returning();

  if (!applicant) {
    res.status(404).json({ error: "Applicant not found" });
    return;
  }

  await logAudit("UPDATE_APPLICANT", actorName(req.user), `Updated applicant id ${id}`, "applicant", id);

  res.json({ ...applicant, createdAt: applicant.createdAt.toISOString() });
});

router.delete("/applicants/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [applicant] = await db.delete(applicantsTable).where(eq(applicantsTable.id, id)).returning();
  if (!applicant) {
    res.status(404).json({ error: "Applicant not found" });
    return;
  }

  await logAudit("DELETE_APPLICANT", actorName(req.user), `Deleted applicant ${applicant.surname} ${applicant.firstName} (id: ${id})`, "applicant", id);

  res.json({ success: true, message: "Applicant deleted" });
});

// PATCH /applicants/bulk-status — change status for multiple applicants at once
router.patch("/applicants/bulk-status", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { ids, status } = req.body as { ids: number[]; status: string };
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ error: "ids array required" });
    return;
  }
  if (!status) {
    res.status(400).json({ error: "status required" });
    return;
  }

  await db
    .update(applicantsTable)
    .set({ status: status as typeof applicantsTable.status._.data })
    .where(inArray(applicantsTable.id, ids));

  await logAudit(
    "BULK_UPDATE_STATUS",
    actorName(req.user),
    `Bulk changed ${ids.length} applicant(s) status to "${status}"`,
    "applicant"
  );

  res.json({ updated: ids.length, status });
});

router.patch("/applicants/:id/status", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const { status } = req.body as { status: string };
  if (!status) {
    res.status(400).json({ error: "Status required" });
    return;
  }

  const [applicant] = await db
    .update(applicantsTable)
    .set({ status: status as typeof applicantsTable.status._.data })
    .where(eq(applicantsTable.id, id))
    .returning();

  if (!applicant) {
    res.status(404).json({ error: "Applicant not found" });
    return;
  }

  await logAudit("UPDATE_STATUS", actorName(req.user), `Changed applicant id ${id} status to "${status}"`, "applicant", id);

  res.json({ ...applicant, createdAt: applicant.createdAt.toISOString() });
});

export default router;
