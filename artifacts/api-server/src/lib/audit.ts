import { db, auditLogsTable } from "@workspace/db";
import { AuthUser } from "../middlewares/auth";

export async function logAudit(
  action: string,
  actor: string,
  details: string,
  entityType?: string,
  entityId?: number,
): Promise<void> {
  await db.insert(auditLogsTable).values({ action, actor, details, entityType, entityId });
}

export function actorName(user: AuthUser | undefined): string {
  if (!user) return "Unknown";
  return `${user.name} (${user.role})`;
}
