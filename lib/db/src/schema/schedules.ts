import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const schedulesTable = pgTable("schedules", {
  id: serial("id").primaryKey(),
  type: text("type").notNull().default("interview"), // "interview" | "aptitude"
  name: text("name").notNull(),
  interviewDate: text("interview_date").notNull(),
  venue: text("venue").notNull(),
  time: text("time").notNull(),
  panel: text("panel"),
  room: text("room"),
  batch: text("batch"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertScheduleSchema = createInsertSchema(schedulesTable).omit({ id: true, createdAt: true });
export type InsertSchedule = z.infer<typeof insertScheduleSchema>;
export type Schedule = typeof schedulesTable.$inferSelect;
