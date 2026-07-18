import { pgTable, serial, integer, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const accommodationStatusEnum = pgEnum("accommodation_status", [
  "pending",
  "approved",
  "allocated",
  "declined",
]);

export const accommodationRequestsTable = pgTable("accommodation_requests", {
  id: serial("id").primaryKey(),
  applicantId: integer("applicant_id").notNull().unique(),

  // Applicant snapshot (denormalised for easy reporting)
  mohPin:       text("moh_pin").notNull(),
  serialNumber: text("serial_number"),
  name:         text("name").notNull(),
  programme:    text("programme").notNull(),
  gender:       text("gender").notNull(),
  phoneNumber:  text("phone_number"),
  region:       text("region"),
  district:     text("district"),

  // Schedule snapshot
  aptitudeTestDate: text("aptitude_test_date"),
  interviewDate:    text("interview_date"),
  arrivalDate:      text("arrival_date"),

  // Special requirements
  specialRequirements: text("special_requirements"),

  // Hostel allocation (filled by admin)
  hostelName:       text("hostel_name"),
  block:            text("block"),
  roomNumber:       text("room_number"),
  bedNumber:        text("bed_number"),
  allocationStatus: accommodationStatusEnum("allocation_status").notNull().default("pending"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertAccommodationSchema = createInsertSchema(accommodationRequestsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAccommodation = z.infer<typeof insertAccommodationSchema>;
export type AccommodationRequest = typeof accommodationRequestsTable.$inferSelect;
