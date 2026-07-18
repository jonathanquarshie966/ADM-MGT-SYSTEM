import { Router, type IRouter } from "express";
import { db, auditLogsTable } from "@workspace/db";
import { ilike, and, count, asc, desc } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/audit", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const { page = "1", limit = "50", action, actor } = req.query as Record<string, string>;

  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10)));
  const offset = (pageNum - 1) * limitNum;

  const conditions: ReturnType<typeof ilike>[] = [];
  if (action) conditions.push(ilike(auditLogsTable.action, `%${action}%`));
  if (actor) conditions.push(ilike(auditLogsTable.actor, `%${actor}%`));

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [totalResult, data] = await Promise.all([
    db.select({ count: count() }).from(auditLogsTable).where(where),
    db
      .select()
      .from(auditLogsTable)
      .where(where)
      .orderBy(desc(auditLogsTable.createdAt))
      .limit(limitNum)
      .offset(offset),
  ]);

  res.json({
    data: data.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
    total: Number(totalResult[0]?.count ?? 0),
    page: pageNum,
    limit: limitNum,
  });
});

export default router;
