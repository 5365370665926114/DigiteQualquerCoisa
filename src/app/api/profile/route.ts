import { cleanName, clientIp, isClientId, rateLimit } from "@/server/guards";
import { getProfile, renameProfile } from "@/server/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!isClientId(clientId)) return Response.json({ error: "bad_request" }, { status: 400 });
  if (!rateLimit(`prof:${clientIp(req)}`, 30, 10_000).ok) return Response.json({ error: "rate_limited" }, { status: 429 });
  const name = cleanName(new URL(req.url).searchParams.get("name"), clientId);
  return Response.json({ profile: await getProfile(clientId, name) });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const clientId = body.clientId;
  if (!isClientId(clientId)) return Response.json({ error: "bad_request" }, { status: 400 });
  if (!rateLimit(`rename:${clientIp(req)}:${clientId}`, 5, 60_000).ok) return Response.json({ error: "rate_limited" }, { status: 429 });
  return Response.json({ profile: await renameProfile(clientId, cleanName(body.name, clientId)) });
}
