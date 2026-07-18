import { pgTable, serial, text, timestamp, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const smsStatusEnum = pgEnum("sms_status", ["sent", "failed", "pending"]);

export const smsTemplatesTable = pgTable("sms_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertSmsTemplateSchema = createInsertSchema(smsTemplatesTable).omit({ id: true, createdAt: true });
export type InsertSmsTemplate = z.infer<typeof insertSmsTemplateSchema>;
export type SmsTemplate = typeof smsTemplatesTable.$inferSelect;

export const smsLogsTable = pgTable("sms_logs", {
  id: serial("id").primaryKey(),
  recipient: text("recipient").notNull(),
  applicantId: integer("applicant_id"),
  message: text("message").notNull(),
  status: smsStatusEnum("status").notNull().default("pending"),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertSmsLogSchema = createInsertSchema(smsLogsTable).omit({ id: true, sentAt: true });
export type InsertSmsLog = z.infer<typeof insertSmsLogSchema>;
export type SmsLog = typeof smsLogsTable.$inferSelect;
