import { Router, type IRouter } from "express";
import { db, smsTemplatesTable, smsLogsTable, applicantsTable } from "@workspace/db";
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
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [template] = await db
    .update(smsTemplatesTable)
    .set(req.body as Partial<typeof smsTemplatesTable.$inferInsert>)
    .where(eq(smsTemplatesTable.id, id))
    .returning();

  if (!template) {
    res.status(404).json({ error: "Template not found" });
    return;
  }

  res.json({ ...template, createdAt: template.createdAt.toISOString() });
});

router.post("/sms/send", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { message, filter } = req.body as {
    message: string;
    filter?: {
      programme?: string;
      interviewDate?: string;
      interviewGroup?: string;
      applicantIds?: number[];
      all?: boolean;
    };
  };

  if (!message) {
    res.status(400).json({ error: "Message is required" });
    return;
  }

  // Get target applicants based on filter
  let applicants: Array<{ id: number; phoneNumber: string | null; surname: string }> = [];

  if (filter?.applicantIds && filter.applicantIds.length > 0) {
    applicants = await db
      .select({ id: applicantsTable.id, phoneNumber: applicantsTable.phoneNumber, surname: applicantsTable.surname })
      .from(applicantsTable)
      .where(inArray(applicantsTable.id, filter.applicantIds));
  } else {
    const conditions: ReturnType<typeof eq>[] = [];
    if (filter?.programme) conditions.push(eq(applicantsTable.programme, filter.programme));
    if (filter?.interviewDate) conditions.push(eq(applicantsTable.interviewDate, filter.interviewDate));
    if (filter?.interviewGroup) conditions.push(eq(applicantsTable.interviewGroup, filter.interviewGroup));

    applicants = await db
      .select({ id: applicantsTable.id, phoneNumber: applicantsTable.phoneNumber, surname: applicantsTable.surname })
      .from(applicantsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined);
  }

  let sent = 0;
  let failed = 0;

  // Simulate SMS sending — record logs
  for (const a of applicants) {
    const phone = a.phoneNumber ?? "";
    if (!phone) {
      await db.insert(smsLogsTable).values({
        recipient: `Applicant ${a.id} (no phone)`,
        applicantId: a.id,
        message,
        status: "failed",
      });
      failed++;
    } else {
      // In production, integrate with SMS provider here
      await db.insert(smsLogsTable).values({
        recipient: phone,
        applicantId: a.id,
        message,
        status: "sent",
      });
      sent++;
    }
  }

  await logAudit("SEND_BULK_SMS", actorName(req.user), `Sent bulk SMS to ${sent} recipients, ${failed} failed`, "sms");

  res.json({ sent, failed });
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
