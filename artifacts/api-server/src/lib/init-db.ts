/**
 * Runs on every server startup.
 * Ensures all staff accounts exist in the database with correct credentials.
 * This is the canonical fix for production databases that have wrong/missing password hashes.
 */
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

const STAFF = [
  { username: "admin",         email: "admin@cnmtanoso.edu.gh",  name: "Administrator", role: "admin"         as const, password: "admin123" },
  { username: "interviewer_a", email: "panela@cnmtanoso.edu.gh", name: "Panel A",       role: "interviewer_a" as const, password: "admin123" },
  { username: "interviewer_b", email: "panelb@cnmtanoso.edu.gh", name: "Panel B",       role: "interviewer_b" as const, password: "admin123" },
  { username: "interviewer_c", email: "panelc@cnmtanoso.edu.gh", name: "Panel C",       role: "interviewer_c" as const, password: "admin123" },
];

const APPLICANTS = [
  { username: "MOH001001", name: "Asante, Akua",       role: "applicant" as const, password: "admin123" },
  { username: "MOH001002", name: "Mensah, Kofi",       role: "applicant" as const, password: "admin123" },
  { username: "MOH001003", name: "Owusu, Abena",       role: "applicant" as const, password: "admin123" },
  { username: "MOH001004", name: "Boateng, Kwame",     role: "applicant" as const, password: "admin123" },
  { username: "MOH001005", name: "Acheampong, Akosua", role: "applicant" as const, password: "admin123" },
];

export async function initDb(): Promise<void> {
  logger.info("Running database initialization check...");

  const allAccounts = [...STAFF, ...APPLICANTS];

  for (const account of allAccounts) {
    const [existing] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.username, account.username))
      .limit(1);

    const correctHash = bcrypt.hashSync(account.password, 10);

    if (!existing) {
      // Create missing account
      await db.insert(usersTable).values({
        username:     account.username,
        passwordHash: correctHash,
        name:         account.name,
        role:         account.role,
        email:        "email" in account ? (account as any).email : null,
      });
      logger.info({ username: account.username }, "Created missing user account");
    } else {
      // Always sync password hash and email so production stays correct
      const hashIsValid = bcrypt.compareSync(account.password, existing.passwordHash);
      const emailOk = "email" in account ? existing.email === (account as any).email : true;

      if (!hashIsValid || !emailOk) {
        await db
          .update(usersTable)
          .set({
            passwordHash: correctHash,
            ...("email" in account ? { email: (account as any).email } : {}),
            name: account.name,
          })
          .where(eq(usersTable.username, account.username));
        logger.info({ username: account.username }, "Fixed user credentials");
      }
    }
  }

  logger.info("Database initialization complete.");
}
