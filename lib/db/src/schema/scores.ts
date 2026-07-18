import { pgTable, serial, integer, numeric, timestamp, boolean, text, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const aptitudeScoresTable = pgTable("aptitude_scores", {
  id: serial("id").primaryKey(),
  applicantId: integer("applicant_id").notNull().unique(),
  score: numeric("score", { precision: 5, scale: 2 }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertAptitudeScoreSchema = createInsertSchema(aptitudeScoresTable).omit({ id: true, updatedAt: true });
export type InsertAptitudeScore = z.infer<typeof insertAptitudeScoreSchema>;
export type AptitudeScore = typeof aptitudeScoresTable.$inferSelect;

export const interviewScoresTable = pgTable("interview_scores", {
  id: serial("id").primaryKey(),
  applicantId: integer("applicant_id").notNull(),
  interviewerId: integer("interviewer_id").notNull(),
  appearance: numeric("appearance", { precision: 4, scale: 2 }).notNull().default("0"),
  communicationSkills: numeric("communication_skills", { precision: 4, scale: 2 }).notNull().default("0"),
  professionalAttitude: numeric("professional_attitude", { precision: 4, scale: 2 }).notNull().default("0"),
  knowledgeCriticalThinking: numeric("knowledge_critical_thinking", { precision: 4, scale: 2 }).notNull().default("0"),
  generalPerformance: numeric("general_performance", { precision: 4, scale: 2 }).notNull().default("0"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (t) => [
  unique("interview_scores_applicant_interviewer_unique").on(t.applicantId, t.interviewerId),
]);

export const insertInterviewScoreSchema = createInsertSchema(interviewScoresTable).omit({ id: true, updatedAt: true });
export type InsertInterviewScore = z.infer<typeof insertInterviewScoreSchema>;
export type InterviewScore = typeof interviewScoresTable.$inferSelect;

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
