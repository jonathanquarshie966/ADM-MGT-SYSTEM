import { pgTable, serial, text, timestamp, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const applicantStatusEnum = pgEnum("applicant_status", [
  "Application Submitted",
  "Under Review",
  "Invited for Interview",
  "Interview Completed",
  "Shortlisted",
  "Verified",
  "Temporary Admission",
  "Not Selected",
]);

export const genderEnum = pgEnum("gender", ["Male", "Female"]);

export const applicantsTable = pgTable("applicants", {
  id: serial("id").primaryKey(),
  mohPin: text("moh_pin").notNull().unique(),
  serialNumber: text("serial_number").notNull().unique(),
  surname: text("surname").notNull(),
  firstName: text("first_name").notNull(),
  otherNames: text("other_names"),
  gender: genderEnum("gender").notNull(),
  programme: text("programme").notNull(),
  phoneNumber: text("phone_number"),
  email: text("email"),
  region: text("region"),
  district: text("district"),
  // Academic details
  applicationType: text("application_type"),       // e.g. "WASSCE"
  aggregateGrade: integer("aggregate_grade"),       // e.g. 19
  waecResults: text("waec_results"),                // JSON array of {course,subject,grade,indexNumber,examDate}
  // Personal details
  ghanaCard: text("ghana_card"),
  dateOfBirth: text("date_of_birth"),
  birthPlace: text("birth_place"),
  nationality: text("nationality"),
  languages: text("languages"),
  medicalCondition: text("medical_condition"),
  // Contact / address
  residentialAddress: text("residential_address"),
  city: text("city"),
  digitalAddress: text("digital_address"),
  // Guardian
  guardianName: text("guardian_name"),
  guardianPhone: text("guardian_phone"),
  interviewDate: text("interview_date"),
  interviewGroup: text("interview_group"),
  scheduleId: integer("schedule_id"),         // interview schedule
  aptitudeScheduleId: integer("aptitude_schedule_id"), // aptitude test schedule
  aptitudeDate: text("aptitude_date"),        // denormalised date from aptitude schedule
  assignedPanel: text("assigned_panel"),       // "Panel A" | "Panel B" | null
  status: applicantStatusEnum("status").notNull().default("Application Submitted"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertApplicantSchema = createInsertSchema(applicantsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertApplicant = z.infer<typeof insertApplicantSchema>;
export type Applicant = typeof applicantsTable.$inferSelect;
