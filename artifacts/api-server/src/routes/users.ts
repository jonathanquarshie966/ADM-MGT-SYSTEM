import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq, ne } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { logAudit, actorName } from "../lib/audit";

const router: IRouter = Router();

const PANEL_ROLES = ["admin", "principal", "accommodation", "interviewer_a", "interviewer_b", "interviewer_c"] as const;

function safeUser(u: typeof usersTable.$inferSelect) {
  return { id: u.id, username: u.username, name: u.name, email: u.email ?? null, role: u.role };
}

// GET /users — list all staff (non-applicant) users
router.get("/users", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const users = await db
    .select()
    .from(usersTable)
    .where(ne(usersTable.role, "applicant"))
    .orderBy(usersTable.role, usersTable.name);
  res.json(users.map(safeUser));
});

// POST /users — create a new staff user
router.post("/users", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { username, name, email, password, role } = req.body as {
    username?: string; name?: string; email?: string; password?: string; role?: string;
  };

  if (!username || !name || !password || !role) {
    res.status(400).json({ error: "username, name, password and role are required" });
    return;
  }
  if (!PANEL_ROLES.includes(role as any)) {
    res.status(400).json({ error: `role must be one of: ${PANEL_ROLES.join(", ")}` });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  // Check username uniqueness
  const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.username, username)).limit(1);
  if (existing) {
    res.status(400).json({ error: "Username already exists" });
    return;
  }

  const hash = bcrypt.hashSync(password, 10);
  const [user] = await db.insert(usersTable).values({
    username,
    name,
    email: email || null,
    passwordHash: hash,
    role: role as typeof PANEL_ROLES[number],
  }).returning();

  await logAudit("CREATE_USER", actorName(req.user), `Created user "${username}" with role ${role}`, "user", user.id);
  res.status(201).json(safeUser(user));
});

// PATCH /users/:id — update name, email, or password
router.patch("/users/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
  if (!existing || existing.role === "applicant") {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const { name, email, password, role } = req.body as { name?: string; email?: string; password?: string; role?: string };
  const updates: Partial<typeof usersTable.$inferInsert> = {};

  if (name) updates.name = name;
  if (email !== undefined) updates.email = email || null;
  if (password) {
    if (password.length < 6) { res.status(400).json({ error: "Password must be at least 6 characters" }); return; }
    updates.passwordHash = bcrypt.hashSync(password, 10);
  }
  if (role) {
    if (!PANEL_ROLES.includes(role as any)) {
      res.status(400).json({ error: `Invalid role` }); return;
    }
    updates.role = role as typeof PANEL_ROLES[number];
  }

  const [updated] = await db.update(usersTable).set(updates).where(eq(usersTable.id, id)).returning();
  await logAudit("UPDATE_USER", actorName(req.user), `Updated user "${existing.username}"`, "user", id);
  res.json(safeUser(updated));
});

// DELETE /users/:id
router.delete("/users/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
  if (!existing || existing.role === "applicant") {
    res.status(404).json({ error: "User not found" });
    return;
  }
  // Prevent deleting own account
  if (req.user?.id === id) {
    res.status(400).json({ error: "You cannot delete your own account" });
    return;
  }

  await db.delete(usersTable).where(eq(usersTable.id, id));
  await logAudit("DELETE_USER", actorName(req.user), `Deleted user "${existing.username}"`, "user", id);
  res.json({ success: true, message: "User deleted" });
});

export default router;
