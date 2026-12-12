import { MAP_IDS, type MapId } from "@/reality/types";
import { publicView, settleWorld } from "@/reality/world";
import { clientIp, isClientId, isWorldId, rateLimit } from "@/server/guards";
import { loadWorld } from "@/server/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const clientId = url.searchParams.get("clientId");
  const mapParam = url.searchParams.get("map") ?? "reality_city";
  if (!isWorldId(id) || !isClientId(clientId)) return Response.json({ error: "bad_request" }, { status: 400 });
  const rl = rateLimit(`get:${clientIp(req)}:${clientId}`, 60, 10_000);
  if (!rl.ok) return Response.json({ error: "rate_limited" }, { status: 429 });
  const map: MapId = (MAP_IDS as readonly string[]).includes(mapParam) ? (mapParam as MapId) : "reality_city";
  try {
    const { state, version } = await loadWorld(id, map, clientId);
    const view = structuredClone(state);
    settleWorld(view, Date.now());
    return Response.json({ world: publicView(view), version, serverTime: Date.now() });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
