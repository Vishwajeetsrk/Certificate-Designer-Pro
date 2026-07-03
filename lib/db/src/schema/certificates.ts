import { integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { projectsTable } from "./projects";

export const certificatesTable = pgTable("certificates", {
  id: serial("id").primaryKey(),
  certificateCode: text("certificate_code").notNull().unique(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projectsTable.id, { onDelete: "cascade" }),
  studentName: text("student_name").notNull(),
  courseName: text("course_name").notNull(),
  issueDate: timestamp("issue_date", { withTimezone: true }).notNull().defaultNow(),
  completionDate: text("completion_date").notNull(),
  verificationUrl: text("verification_url").notNull(),
  status: text("status").notNull().default("issued"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCertificateSchema = createInsertSchema(certificatesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertCertificate = z.infer<typeof insertCertificateSchema>;
export type CertificateRow = typeof certificatesTable.$inferSelect;
