import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, applicantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { signToken, requireAuth } from "../middlewares/auth";
import { logAudit } from "../lib/audit";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const { identifier, password = "", role } = req.body as {
    identifier: string;
    password?: string;
    role?: string;
  };
  if (!identifier) {
    res.status(400).json({ error: "Missing identifier" });
    return;
  }

  // ── Applicant login: MOH PIN + Serial Number ──────────────────────────────
  if (role === "applicant") {
    const [applicant] = await db
      .select()
      .from(applicantsTable)
      .where(eq(applicantsTable.mohPin, identifier.trim().toUpperCase()))
      .limit(1);

    if (!applicant || applicant.serialNumber.toUpperCase() !== password.trim().toUpperCase()) {
      res.status(401).json({ error: "Invalid MOH PIN or Serial Number" });
      return;
    }

    const authUser = {
      id: applicant.id,
      username: applicant.mohPin,
      name: `${applicant.firstName} ${applicant.surname}`,
      role: "applicant" as const,
      email: null,
    };

    const token = signToken(authUser);
    await logAudit("LOGIN", authUser.name, "Applicant logged in via MOH PIN + Serial Number", "user", applicant.id);
    res.json({ token, user: authUser });
    return;
  }

  // ── Staff login: username / email + password ───────────────────────────────
  const { or } = await import("drizzle-orm");
  const [user] = await db
    .select()
    .from(usersTable)
    .where(
      identifier.includes("@")
        ? eq(usersTable.email, identifier)
        : or(eq(usersTable.username, identifier), eq(usersTable.email, identifier))!
    )
    .limit(1);

  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const authUser = {
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role as "admin" | "principal" | "interviewer_a" | "interviewer_b" | "interviewer_c" | "accommodation" | "applicant",
    email: user.email ?? null,
  };

  const token = signToken(authUser);
  await logAudit("LOGIN", user.name, `User logged in with role ${user.role}`, "user", user.id);
  res.json({ token, user: authUser });
});

router.get("/auth/me", requireAuth, async (req, res): Promise<void> => {
  res.json(req.user);
});

router.post("/auth/logout", requireAuth, async (req, res): Promise<void> => {
  await logAudit("LOGOUT", req.user!.name, "User logged out", "user", req.user!.id);
  res.json({ success: true, message: "Logged out" });
});

// POST /auth/change-password — authenticated user changes their own password
router.post("/auth/change-password", requireAuth, async (req, res): Promise<void> => {
  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };

  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: "currentPassword and newPassword are required" });
    return;
  }
  if (newPassword.length < 6) {
    res.status(400).json({ error: "New password must be at least 6 characters" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user!.id))
    .limit(1);

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (!bcrypt.compareSync(currentPassword, user.passwordHash)) {
    res.status(401).json({ error: "Current password is incorrect" });
    return;
  }

  const newHash = bcrypt.hashSync(newPassword, 10);
  await db.update(usersTable).set({ passwordHash: newHash }).where(eq(usersTable.id, user.id));
  await logAudit("CHANGE_PASSWORD", user.name, "User changed their own password", "user", user.id);
  res.json({ success: true });
});

export default router;
