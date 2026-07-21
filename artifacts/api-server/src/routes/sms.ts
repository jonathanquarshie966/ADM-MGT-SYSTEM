import { Router, type IRouter } from "express";
import { db, smsTemplatesTable, smsLogsTable, applicantsTable, schedulesTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { logAudit, actorName } from "../lib/audit";

const router: IRouter = Router();

router.get("/sms/templates", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const templates = await db.select().from(smsTemplatesTable).orderBy(smsTemplatesTable.createdAt);
  res.json(templates.map((t) => ({ ...t, createdAt: t.createdAt.toISOString() })));
});

router.post("/sms/templates", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { name, message } = req.body as { name: string; message: string };
  if (!name || !message) {
    res.status(400).json({ error: "Name and message are required" });
    return;
  }
  const [template] = await db.insert(smsTemplatesTable).values({ name, message }).returning();
  res.status(201).json({ ...template, createdAt: template.createdAt.toISOString() });
});

router.patch("/sms/templates/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [template] = await db
    .update(smsTemplatesTable)
    .set(req.body as Partial<typeof smsTemplatesTable.$inferInsert>)
    .where(eq(smsTemplatesTable.id, id))
    .returning();

  if (!template) { res.status(404).json({ error: "Template not found" }); return; }
  res.json({ ...template, createdAt: template.createdAt.toISOString() });
});

/** Replace personalisation tokens in a message template */
function personalise(
  template: string,
  applicant: {
    firstName: string;
    surname: string;
    mohPin: string;
    programme: string;
    interviewDate: string | null;
    aptitudeDate: string | null;
  },
): string {
  const fullName = `${applicant.firstName} ${applicant.surname}`;
  return template
    .replace(/\{name\}/gi, fullName)
    .replace(/\{first_name\}/gi, applicant.firstName)
    .replace(/\{surname\}/gi, applicant.surname)
    .replace(/\{pin\}/gi, applicant.mohPin)
    .replace(/\{programme\}/gi, applicant.programme)
    .replace(/\{interview_date\}/gi, applicant.interviewDate ?? "TBD")
    .replace(/\{aptitude_date\}/gi, applicant.aptitudeDate ?? "TBD")
    .replace(/\{date\}/gi, applicant.interviewDate ?? applicant.aptitudeDate ?? "TBD");
}

// Status values that count as "qualified / admitted"
const QUALIFIED_STATUSES = ["Temporary Admission", "Verified", "Shortlisted"] as const;

router.post("/sms/send", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { message, filter } = req.body as {
    message: string;
    filter?: {
      programme?: string;
      interviewDate?: string;
      interviewGroup?: string;
      scheduleId?: number;
      aptitudeScheduleId?: number;
      applicantIds?: number[];
      status?: string;   // exact status value e.g. "Temporary Admission"
      qualified?: boolean; // shorthand: Shortlisted | Verified | Temporary Admission
      all?: boolean;
    };
  };

  if (!message) {
    res.status(400).json({ error: "Message is required" });
    return;
  }

  // Fetch full applicant records so we can personalise each message
  type ApplicantRow = {
    id: number;
    phoneNumber: string | null;
    firstName: string;
    surname: string;
    mohPin: string;
    programme: string;
    interviewDate: string | null;
    aptitudeDate: string | null;
  };

  const cols = {
    id: applicantsTable.id,
    phoneNumber: applicantsTable.phoneNumber,
    firstName: applicantsTable.firstName,
    surname: applicantsTable.surname,
    mohPin: applicantsTable.mohPin,
    programme: applicantsTable.programme,
    interviewDate: applicantsTable.interviewDate,
    aptitudeDate: applicantsTable.aptitudeDate,
  };

  let applicants: ApplicantRow[] = [];

  if (filter?.applicantIds && filter.applicantIds.length > 0) {
    applicants = await db.select(cols).from(applicantsTable)
      .where(inArray(applicantsTable.id, filter.applicantIds));

  } else if (filter?.scheduleId) {
    applicants = await db.select(cols).from(applicantsTable)
      .where(eq(applicantsTable.scheduleId, filter.scheduleId));

  } else if (filter?.aptitudeScheduleId) {
    applicants = await db.select(cols).from(applicantsTable)
      .where(eq(applicantsTable.aptitudeScheduleId, filter.aptitudeScheduleId));

  } else if (filter?.qualified) {
    applicants = await db.select(cols).from(applicantsTable)
      .where(inArray(applicantsTable.status, [...QUALIFIED_STATUSES]));

  } else if (filter?.status) {
    const conditions: ReturnType<typeof eq>[] = [eq(applicantsTable.status, filter.status)];
    if (filter.programme) conditions.push(eq(applicantsTable.programme, filter.programme));
    applicants = await db.select(cols).from(applicantsTable)
      .where(and(...conditions));

  } else {
    const conditions: ReturnType<typeof eq>[] = [];
    if (filter?.programme)     conditions.push(eq(applicantsTable.programme,     filter.programme));
    if (filter?.interviewDate) conditions.push(eq(applicantsTable.interviewDate, filter.interviewDate));
    if (filter?.interviewGroup)conditions.push(eq(applicantsTable.interviewGroup,filter.interviewGroup));

    applicants = await db.select(cols).from(applicantsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined);
  }

  let sent = 0;
  let failed = 0;

  for (const a of applicants) {
    const personalised = personalise(message, a);
    const phone = a.phoneNumber ?? "";
    if (!phone) {
      await db.insert(smsLogsTable).values({
        recipient: `${a.firstName} ${a.surname} (no phone)`,
        applicantId: a.id,
        message: personalised,
        status: "failed",
      });
      failed++;
    } else {
      // TODO: integrate with real SMS provider (Arkesel / mNotify / Twilio)
      await db.insert(smsLogsTable).values({
        recipient: phone,
        applicantId: a.id,
        message: personalised,
        status: "sent",
      });
      sent++;
    }
  }

  await logAudit(
    "SEND_BULK_SMS",
    actorName(req.user),
    `Sent bulk SMS to ${sent} recipients, ${failed} failed`,
    "sms",
  );

  res.json({ sent, failed, total: applicants.length });
});

/** Preview how many applicants would receive an SMS for a given filter */
router.post("/sms/preview", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { filter } = req.body as {
    filter?: {
      programme?: string;
      scheduleId?: number;
      aptitudeScheduleId?: number;
      status?: string;
      qualified?: boolean;
      all?: boolean;
    };
  };

  let rows: { id: number }[] = [];

  if (filter?.scheduleId) {
    rows = await db.select({ id: applicantsTable.id }).from(applicantsTable)
      .where(eq(applicantsTable.scheduleId, filter.scheduleId));
  } else if (filter?.aptitudeScheduleId) {
    rows = await db.select({ id: applicantsTable.id }).from(applicantsTable)
      .where(eq(applicantsTable.aptitudeScheduleId, filter.aptitudeScheduleId));
  } else if (filter?.qualified) {
    rows = await db.select({ id: applicantsTable.id }).from(applicantsTable)
      .where(inArray(applicantsTable.status, [...QUALIFIED_STATUSES]));
  } else if (filter?.status) {
    const conditions: ReturnType<typeof eq>[] = [eq(applicantsTable.status, filter.status)];
    if (filter.programme) conditions.push(eq(applicantsTable.programme, filter.programme));
    rows = await db.select({ id: applicantsTable.id }).from(applicantsTable)
      .where(and(...conditions));
  } else if (filter?.programme) {
    rows = await db.select({ id: applicantsTable.id }).from(applicantsTable)
      .where(eq(applicantsTable.programme, filter.programme));
  } else {
    rows = await db.select({ id: applicantsTable.id }).from(applicantsTable);
  }

  res.json({ count: rows.length });
});

router.get("/sms/logs", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const logs = await db.select().from(smsLogsTable).orderBy(smsLogsTable.sentAt);
  res.json(
    logs.map((l) => ({
      id: l.id,
      recipient: l.recipient,
      message: l.message,
      status: l.status,
      sentAt: l.sentAt.toISOString(),
    })),
  );
});

export default router;
