import { db } from "@/db";
import { commandLogs } from "@/db/schema";
import { collectTrophy, fireRule } from "@/reality/executor";
import { rewardFor } from "@/reality/progression";
import { runPipeline, type PipelineOutput } from "@/reality/pipeline";
import { LIMITS, MAP_IDS, type Lang, type MapId, type Scope, type WorldState } from "@/reality/types";
import { publicView, settleWorld } from "@/reality/world";
import { COOLDOWNS, activePlayers, cleanName, clientIp, cooldownRemaining, hashId, isClientId, isWorldId, rateLimit, setCooldown } from "@/server/guards";
import { awardProfile, mutateWorld } from "@/server/store";
import { say } from "@/reality/messages";

export const dynamic = "force-dynamic";

const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const clampPos = (v: number) => Math.max(-LIMITS.WORLD_RADIUS, Math.min(LIMITS.WORLD_RADIUS, v));

type Out = { kind: "pipeline"; out: PipelineOutput } | { kind: "simple"; status: string; headline?: string; coins?: number };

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
  const kind = body.kind === "undo" || body.kind === "fire" || body.kind === "collect" ? body.kind : "text";
  const lang: Lang = body.lang === "pt" || body.lang === "es" ? body.lang : "en";
  const rl = rateLimit(`cmd:${clientIp(req)}:${clientId}`, kind === "text" ? 12 : 30, 10_000);
  if (!rl.ok) {
    return Response.json({ status: "rate_limited", headline: say(lang, "r_rate"), messages: [], retryMs: rl.retryMs }, { status: 429 });
  }
  const name = cleanName(body.name, clientId);
  const pos = (body.pos ?? {}) as Record<string, unknown>;
  const playerPos = { x: clampPos(num(pos.x)), y: clampPos(num(pos.y)) };
  const text = typeof body.text === "string" ? body.text : "";
  const mapIn = typeof body.map === "string" && (MAP_IDS as readonly string[]).includes(body.map) ? (body.map as MapId) : "reality_city";
  const solo = id.startsWith("solo-");
  const cd = solo ? COOLDOWNS.solo : COOLDOWNS.shared;
  const started = Date.now();

  try {
    const res = await mutateWorld<Out>(id, mapIn, clientId, async (state: WorldState) => {
      const now = Date.now();
      const w = structuredClone(state);
      settleWorld(w, now);
      const hostActive = activePlayers(id).some((p) => p.id === w.hostId);
      const canGlobalReset = w.hostId === clientId || !hostActive || solo;
      const base = { playerId: clientId, playerName: name, playerPos, canGlobalReset, now };

      if (kind === "fire") {
        const r = fireRule(w, String(body.ruleId ?? ""), { ...base, lang, text: "" });
        if (!r) return { world: null, out: { kind: "simple", status: "ignored" } };
        return { world: r.world, out: { kind: "simple", status: "done" } };
      }
      if (kind === "collect") {
        const r = collectTrophy(w, String(body.entityId ?? ""), { ...base, lang, text: "" });
        return { world: r.ok ? r.world : null, out: { kind: "simple", status: r.ok ? "won" : "ignored", coins: r.ok ? 25 : 0 } };
      }
      const phrase = kind === "undo" ? (lang === "pt" ? "desfazer" : lang === "es" ? "deshacer" : "undo") : text;
      const out = await runPipeline({ text: phrase, world: w, ctx: base, langHint: lang });
      const RANK: Record<Scope, number> = { personal: 0, global: 1, studio: 2 };
      const selected: Scope = body.scope === "personal" || body.scope === "studio" ? body.scope : "global";
      if (out.plan && out.changed && kind === "text" && RANK[out.plan.scope] > RANK[selected]) {
        // permission by scope: the selected scope must cover what the plan touches (the world is NOT modified)
        return { world: null, out: { kind: "pipeline", out: { ...out, status: "rejected", headline: say(out.language, "r_scope", { need: out.plan.scope }), messages: [], world: w, changed: false } } };
      }
      if (out.plan && (out.status === "done" || out.status === "partial")) {
        const scope: Scope = out.plan.scope;
        const key = `${id}:${clientId}:${scope}`;
        const remaining = cooldownRemaining(key);
        if (remaining > 0 && out.plan.operations.some((o) => o.action !== "undo")) {
          const s = Math.ceil(remaining / 1000);
          return { world: null, out: { kind: "pipeline", out: { ...out, status: "cooldown", headline: say(out.language, "r_cooldown", { s }), messages: [], world: w, changed: false } } };
        }
      }
      return { world: out.changed ? out.world : null, out: { kind: "pipeline", out } };
    });

    const o = res.out;
    if (o.kind === "simple") {
      let profile = null;
      if (o.status === "won") {
        const aw = await awardProfile(clientId, name, { xp: 60, coins: o.coins ?? 25, discoveries: ["studio:win"], command: false });
        profile = aw.profile;
      }
      return Response.json({ status: o.status, world: publicView(res.world), version: res.version, profile });
    }
    const out = o.out;
    let profileInfo = null;
    if (out.status === "done" || out.status === "partial") {
      const scope = out.plan?.scope ?? "personal";
      if (out.plan?.operations.some((x) => x.action !== "undo")) setCooldown(`${id}:${clientId}:${scope}`, cd[scope]);
      const preview = { fresh: out.discoveries.length, secrets: out.newSecrets.length };
      const aw = await awardProfile(clientId, name, { ...rewardFor(out.plan?.operations.length ?? 1, preview.fresh, preview.secrets), discoveries: out.discoveries, command: true });
      const r2 = rewardFor(out.plan?.operations.length ?? 1, aw.newDiscoveries.length, out.newSecrets.length);
      profileInfo = { profile: aw.profile, newDiscoveries: aw.newDiscoveries, levelUp: aw.levelUp, reward: r2 };
    }
    // privacy-minimal telemetry
    const logText = out.status === "rejected" || out.status === "invalid" ? null : text.slice(0, 80);
    db.insert(commandLogs)
      .values({
        worldId: id, clientHash: hashId(clientId), map: res.world.map, text: logText, language: out.language, tier: out.tier, status: out.status, intent: out.plan?.intent ?? null,
        latencyMs: Date.now() - started,
      })
      .catch(() => undefined);
    return Response.json({
      status: out.status,
      headline: out.headline,
      messages: out.messages,
      stages: out.stages,
      tier: out.tier,
      language: out.language,
      intent: out.plan?.intent ?? null,
      scope: out.plan?.scope ?? null,
      ops: out.plan?.operations.map((x) => ({ id: x.id, action: x.action })) ?? [],
      suggestions: out.suggestions,
      newSecrets: out.newSecrets,
      latencyMs: Date.now() - started,
      world: publicView(res.world),
      version: res.version,
      ...(profileInfo ?? {}),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    return Response.json({ status: "failed", headline: say(lang, "r_failed"), messages: [], error: msg === "world_conflict" ? "busy" : "unavailable" }, { status: 503 });
  }
}
