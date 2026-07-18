import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { signToken, requireAuth } from "../middlewares/auth";
import { logAudit } from "../lib/audit";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const { identifier, password = "" } = req.body as { identifier: string; password?: string };
  if (!identifier) {
    res.status(400).json({ error: "Missing identifier" });
    return;
  }

  // Accept email or username as identifier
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

  if (!user) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  // Admin accounts bypass password check — email alone is sufficient
  if (user.role !== "admin" && !bcrypt.compareSync(password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const authUser = {
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role as "admin" | "interviewer_a" | "interviewer_b" | "interviewer_c" | "applicant",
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

export default router;
