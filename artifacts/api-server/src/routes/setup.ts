/**
 * POST /api/setup
 *
 * One-time endpoint to seed / repair credentials on a fresh or broken database.
 * Protected by the SETUP_KEY environment variable — never call this in production
 * without that secret set.
 *
 * Body: { key: string, password: string }
 *   key      — must match process.env.SETUP_KEY
 *   password — the password to apply to all staff accounts
 */
import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

router.post("/setup", async (req, res): Promise<void> => {
  const setupKey = process.env.SETUP_KEY;
  if (!setupKey) {
    res.status(503).json({ error: "Setup endpoint is not configured on this server." });
    return;
  }

  const { key, password } = req.body as { key?: string; password?: string };

  if (!key || key !== setupKey) {
    res.status(401).json({ error: "Invalid setup key." });
    return;
  }

  if (!password || password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters." });
    return;
  }

  const hash = bcrypt.hashSync(password, 10);

  // Staff accounts to guarantee exist — upsert by username
  const staff = [
    { username: "admin",        email: "admin@cnmtanoso.edu.gh",  name: "Administrator",  role: "admin"        as const },
    { username: "interviewer_a", email: "panela@cnmtanoso.edu.gh", name: "Panel A",        role: "interviewer_a" as const },
    { username: "interviewer_b", email: "panelb@cnmtanoso.edu.gh", name: "Panel B",        role: "interviewer_b" as const },
    { username: "interviewer_c", email: "panelc@cnmtanoso.edu.gh", name: "Panel C",        role: "interviewer_c" as const },
  ];

  const results: string[] = [];

  for (const s of staff) {
    const [existing] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.username, s.username))
      .limit(1);

    if (existing) {
      await db
        .update(usersTable)
        .set({ passwordHash: hash, email: s.email, name: s.name })
        .where(eq(usersTable.username, s.username));
      results.push(`updated: ${s.username}`);
    } else {
      await db.insert(usersTable).values({
        username:     s.username,
        passwordHash: hash,
        name:         s.name,
        role:         s.role,
        email:        s.email,
      });
      results.push(`created: ${s.username}`);
    }
  }

  res.json({ ok: true, results });
});

export default router;
