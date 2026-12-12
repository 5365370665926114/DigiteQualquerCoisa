import { aiEnabled, aiInterpret } from "./ai";
import { CATALOG, MAP_SUGGESTIONS, SUGGESTIONS } from "./catalog";
import { executePlan, type ExecCtx, type OpResult } from "./executor";
import { interpretLocal } from "./interpreter";
import { say } from "./messages";
import { checkText } from "./safety";
import { detectLanguage, hashString, normalizeText, tokenize } from "./text";
import { validatePlan } from "./validator";
import { settleWorld } from "./world";
import { ENGINE_VERSION, LIMITS, type Lang, type Plan, type PipelineStatus, type StageTrace, type Tier, type WorldState } from "./types";

/**
 * RealityOS pipeline:
 * moderation -> language -> semantic cache -> local interpreter -> (optional AI) -> schema validation ->
 * resource budget -> transactional execution -> result report. Every stage reports real timing.
 */
export interface PipelineInput {
  text: string;
  world: WorldState;
  ctx: Omit<ExecCtx, "lang" | "text" | "now"> & { now?: number };
  langHint?: Lang;
}

export interface PipelineOutput {
  status: PipelineStatus;
  headline: string;
  messages: string[];
  world: WorldState;
  changed: boolean;
  plan: Plan | null;
  results: OpResult[];
  stages: StageTrace[];
  tier: Tier | null;
  language: Lang;
  suggestions: string[];
  discoveries: string[];
  newSecrets: string[];
  latencyMs: number;
}

// SemanticCache: plans are symbolic (targets are resolved at execution time), so they can be reused.
// The key includes engine version, map and normalised text; entries expire and the cache is bounded.
const CACHE_MAX = 500;
const CACHE_TTL = 60 * 60 * 1000;
const cache = new Map<string, { plan: Plan; at: number }>();

function cacheGet(key: string): Plan | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return structuredClone(hit.plan);
}
function cacheSet(key: string, plan: Plan) {
  if (cache.size >= CACHE_MAX) {
    const first = cache.keys().next().value;
    if (first !== undefined) cache.delete(first);
  }
  cache.set(key, { plan: structuredClone(plan), at: Date.now() });
}
export function cacheSize() {
  return cache.size;
}

export function suggestionsFor(lang: Lang, map: WorldState["map"], seed: number, n = 4): string[] {
  const pool = [...MAP_SUGGESTIONS[map][lang], ...SUGGESTIONS[lang]];
  const out: string[] = [];
  let h = seed >>> 0;
  while (out.length < Math.min(n, pool.length)) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const s = pool[h % pool.length];
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

function estimateCost(plan: Plan): number {
  let c = 0;
  for (const op of plan.operations) {
    const p = op.parameters;
    if (op.action === "spawn_entity") c += (CATALOG[String(p.entity)]?.cost ?? 3) * Number(p.quantity ?? 1);
    else if (op.action === "build_structure") c += (CATALOG[String(p.structure)]?.cost ?? 10) * Number(p.quantity ?? 1);
    else if (op.action === "build_course") c += 3 * Number(p.platforms ?? 10) + 3 * Number(p.obstacles ?? 0);
    else c += 2;
  }
  return c;
}

export async function runPipeline(input: PipelineInput): Promise<PipelineOutput> {
  const t0 = Date.now();
  const stages: StageTrace[] = [];
  const lap = (stage: StageTrace["stage"], start: number, note?: string) => stages.push({ stage, ms: Date.now() - start, note });
  const now = input.ctx.now ?? Date.now();
  const world = input.world;
  let lang: Lang = input.langHint ?? "en";
  const base = (status: PipelineStatus, headlineKey: string, extra: Partial<PipelineOutput> = {}, vars: Record<string, string | number> = {}): PipelineOutput => ({
    status, headline: say(lang, headlineKey, vars), messages: [], world, changed: false, plan: null, results: [], stages, tier: null, language: lang,
    suggestions: [], discoveries: [], newSecrets: [], latencyMs: Date.now() - t0, ...extra,
  });

  // 1. moderation / input validation
  let s = Date.now();
  const verdict = checkText(input.text);
  lap("moderation", s, verdict.ok ? "ok" : verdict.code);
  const tokens = tokenize(input.text ?? "");
  lang = tokens.length ? detectLanguage(tokens) : lang;
  if (!verdict.ok) {
    const key = verdict.code === "injection" ? "r_injection" : verdict.code === "pii" ? "r_pii" : verdict.code === "empty" ? "r_empty" : verdict.code === "too_long" ? "r_too_long" : "r_rejected";
    return base("rejected", key, {}, { max: LIMITS.MAX_TEXT });
  }

  // 2. language
  s = Date.now();
  lap("language", s, lang);

  // 3. semantic cache
  s = Date.now();
  const norm = normalizeText(input.text);
  const cacheKey = `${ENGINE_VERSION}|${world.map}|${norm}`;
  let plan = cacheGet(cacheKey);
  let tier: Tier | null = plan ? "cache" : null;
  lap("cache", s, plan ? "hit" : "miss");

  // 4. interpretation (local first, AI only as fallback)
  s = Date.now();
  if (!plan) {
    const local = interpretLocal(input.text, world.map);
    lang = local.language;
    if (local.plan && local.confidence >= 0.5) {
      plan = local.plan;
      tier = "local";
    } else if (aiEnabled()) {
      const ai = await aiInterpret(input.text, world.map);
      if (ai) {
        ai.language = lang;
        plan = ai;
        tier = "ai";
      }
    }
    if (!plan && local.plan) {
      plan = local.plan; // low confidence local plan is still better than nothing
      tier = "local";
    }
  } else {
    plan.tier = "cache";
    plan.language = lang;
  }
  lap("interpret", s, tier ?? "none");
  if (!plan) {
    return base("incompatible", "r_incompatible", { suggestions: suggestionsFor(lang, world.map, hashString(norm)) });
  }
  plan.language = lang;

  // 5. schema validation
  s = Date.now();
  const v = validatePlan(plan);
  lap("validate", s, v.ok ? "ok" : v.errors[0]);
  if (!v.ok) return base("invalid", "r_invalid", { plan, tier });

  // 6. resource budget
  s = Date.now();
  const cost = estimateCost(plan);
  lap("budget", s, `cost=${cost}`);
  if (cost > LIMITS.MAX_COST) return base("rejected", "r_rejected", { plan, tier });
  if (tier !== "cache" && plan.confidence >= 0.5 && plan.meta?.unparsed.length === 0) cacheSet(cacheKey, plan);

  // 7. execution (transactional)
  s = Date.now();
  const execCtx: ExecCtx = { ...input.ctx, now, lang, text: input.text.slice(0, LIMITS.MAX_TEXT) };
  const res = executePlan(plan, world, execCtx);
  lap("execute", s, res.status);

  // 8. report
  s = Date.now();
  const messages: string[] = res.results.map((r) => r.msg);
  messages.push(...res.notes);
  for (const label of plan.meta?.approximations ?? []) messages.push(say(lang, "n_approx", { label }));
  if (plan.notes.includes("disappear_unsupported")) messages.push(say(lang, "n_disappear"));
  for (const u of plan.meta?.unparsed ?? []) messages.push(say(lang, "n_unparsed", { label: u.slice(0, 60) }));
  const partial = res.status === "partial" || (res.status === "done" && (plan.meta?.unparsed.length ?? 0) > 0);
  const status: PipelineStatus = res.status === "failed" ? "failed" : partial ? "partial" : "done";
  lap("report", s);
  const changed = res.world !== world;
  if (changed) settleWorld(res.world, now);
  return {
    status,
    headline: say(lang, status === "failed" ? "r_failed" : status === "partial" ? "r_partial" : "r_done"),
    messages,
    world: res.world,
    changed,
    plan,
    results: res.results,
    stages,
    tier,
    language: lang,
    suggestions: status === "failed" ? suggestionsFor(lang, world.map, hashString(norm) + 1) : [],
    discoveries: res.discoveries,
    newSecrets: res.newSecrets,
    latencyMs: Date.now() - t0,
  };
}
