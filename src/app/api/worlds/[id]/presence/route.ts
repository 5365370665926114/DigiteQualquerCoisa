import { LIMITS } from "@/reality/types";
import { activePlayers, cleanName, clientIp, isClientId, isWorldId, rateLimit, touchPresence } from "@/server/guards";
import { worldVersion } from "@/server/store";

export const dynamic = "force-dynamic";

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-LIMITS.WORLD_RADIUS, Math.min(LIMITS.WORLD_RADIUS * 2, v)) : 0);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "bad_json" }, { status: 400 });
  }
  const clientId = body.clientId;
  if (!isWorldId(id) || !isClientId(clientId)) return Response.json({ error: "bad_request" }, { status: 400 });
  if (!rateLimit(`pres:${clientIp(req)}:${clientId}`, 30, 10_000).ok) return Response.json({ error: "rate_limited" }, { status: 429 });
  touchPresence(id, { id: clientId, name: cleanName(body.name, clientId), x: num(body.x), y: num(body.y), z: num(body.z), at: Date.now() });
  const version = await worldVersion(id);
  const players = activePlayers(id).filter((p) => p.id !== clientId).slice(0, 29);
  return Response.json({ version, players, count: players.length + 1 });
}
