import { sql } from "drizzle-orm";
import { db } from "@/db";
import { aiStatus } from "@/reality/ai";
import { cacheSize } from "@/reality/pipeline";
import { ENGINE_VERSION } from "@/reality/types";
import { clientIp, rateLimit } from "@/server/guards";

export const dynamic = "force-dynamic";

/** Aggregate telemetry (no personal data). Intended for the admin/ops view. */
export async function GET(req: Request) {
  if (!rateLimit(`stats:${clientIp(req)}`, 20, 10_000).ok) return Response.json({ error: "rate_limited" }, { status: 429 });
  db.execute(sql`delete from command_logs where created_at < now() - interval '14 days'`).catch(() => undefined);
  const totals = await db.execute(sql`
    select count(*)::int as total,
           coalesce(avg(latency_ms),0)::int as avg_ms,
           coalesce(percentile_cont(0.95) within group (order by latency_ms),0)::int as p95_ms
    from command_logs where created_at > now() - interval '24 hours'`);
  const byStatus = await db.execute(sql`select status, count(*)::int as n from command_logs where created_at > now() - interval '24 hours' group by status order by n desc`);
  const byTier = await db.execute(sql`select coalesce(tier,'none') as tier, count(*)::int as n from command_logs where created_at > now() - interval '24 hours' group by 1 order by n desc`);
  const byMap = await db.execute(sql`select map, count(*)::int as n from command_logs where created_at > now() - interval '24 hours' group by map order by n desc`);
  const byIntent = await db.execute(sql`select coalesce(intent,'-') as intent, count(*)::int as n from command_logs where created_at > now() - interval '24 hours' group by 1 order by n desc limit 8`);
  return Response.json({
    engine: ENGINE_VERSION,
    window: "24h",
    totals: totals.rows[0],
    byStatus: byStatus.rows,
    byTier: byTier.rows,
    byMap: byMap.rows,
    topIntents: byIntent.rows,
    cacheEntries: cacheSize(),
    ai: aiStatus(),
  });
}
