import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.SESSION_SECRET || "ams-secret-key-change-in-production";

export interface AuthUser {
  id: number;
  username: string;
  name: string;
  role: "admin" | "principal" | "interviewer_a" | "interviewer_b" | "interviewer_c" | "accommodation" | "applicant";
  email: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: "24h" });
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const token = authHeader.slice(7);
  try {
    const user = jwt.verify(token, JWT_SECRET) as AuthUser;
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireRole(...roles: AuthUser["role"][]): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  };
}

export const requireAdmin = requireRole("admin", "principal");
export const requireInterviewer = requireRole("interviewer_a", "interviewer_b", "interviewer_c");
export const requireAdminOrInterviewer = requireRole("admin", "interviewer_a", "interviewer_b", "interviewer_c");
export const requireAccommodation = requireRole("admin", "accommodation");
