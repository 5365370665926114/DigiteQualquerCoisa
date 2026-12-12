import { CATALOG, ENTITIES, MAP_META, MATERIALS } from "./catalog";
import { say, term } from "./messages";
import { hashString, mulberry32 } from "./text";
import { coreOf, settleWorld } from "./world";
import {
  LIMITS, type ActionName, type Lang, type MapId, type Operation, type Plan, type PlayerState, type Rule, type WorldEntity, type WorldState,
} from "./types";

/**
 * ExecutionEngine + TransactionManager + RollbackManager + ConflictResolver.
 * Pure & deterministic: executePlan(plan, world, ctx) -> new world. The input world is never mutated;
 * if every operation fails, the original world is returned (rollback).
 */
export interface ExecCtx {
  playerId: string;
  playerName: string;
  playerPos: { x: number; y: number };
  now: number;
  lang: Lang;
  canGlobalReset: boolean;
  text: string;
  noSnapshot?: boolean;
  ruleFire?: boolean;
}

export interface OpResult {
  opId: string;
  action: ActionName;
  ok: boolean;
  code?: string;
  msg: string;
  created?: string[];
}

export interface ExecResult {
  world: WorldState;
  status: "done" | "partial" | "failed";
  results: OpResult[];
  discoveries: string[];
  newSecrets: string[];
  notes: string[];
}

type Mutable = { scale: number; color: string; material: string; components: string[]; abilities: { name: string; until: number | null }[] };
type Target = { kind: "entity"; e: WorldEntity } | { kind: "player"; p: PlayerState };

class OpError extends Error {
  constructor(public code: string, public vars: Record<string, string | number> = {}) {
    super(code);
  }
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const PALETTE = ["#38A8FF", "#FFD43B", "#9565F5", "#36CF83", "#FF5869", "#FF8A4C", "#F5F7FC"];

interface St {
  w: WorldState;
  ctx: ExecCtx;
  rng: () => number;
  opEnts: Map<string, string[]>;
  discoveries: Set<string>;
  notes: string[];
}

function ensurePlayer(st: St): PlayerState {
  const { w, ctx } = st;
  let p = w.players[ctx.playerId];
  if (!p) {
    p = { id: ctx.playerId, name: ctx.playerName.slice(0, 20), form: null, formUntil: null, scale: 1, color: "", material: "", components: [], abilities: [], updatedAt: ctx.now };
    w.players[ctx.playerId] = p;
  }
  p.updatedAt = ctx.now;
  p.name = ctx.playerName.slice(0, 20);
  return p;
}

function overlaps(w: WorldState, x: number, y: number, size: number): boolean {
  for (const e of w.entities) {
    const min = 1.6 + size * 0.5 + e.scale * (e.category === "structure" ? 2.2 : 0.6);
    const dx = e.x - x;
    const dy = e.y - y;
    if (dx * dx + dy * dy < min * min) return true;
  }
  return false;
}

function findSpot(st: St, around: { x: number; y: number } | null, rMin: number, rMax: number, size: number): { x: number; y: number } {
  const base = around ?? st.ctx.playerPos;
  let last = { x: base.x, y: base.y };
  for (let i = 0; i < 16; i++) {
    const a = st.rng() * Math.PI * 2;
    const r = rMin + st.rng() * (rMax - rMin) + i * 0.6;
    const x = clamp(base.x + Math.cos(a) * r, -LIMITS.WORLD_RADIUS + 3, LIMITS.WORLD_RADIUS - 3);
    const y = clamp(base.y + Math.sin(a) * r, -LIMITS.WORLD_RADIUS + 3, LIMITS.WORLD_RADIUS - 3);
    last = { x, y };
    if (!overlaps(st.w, x, y, size)) return last;
  }
  return last;
}

function ensureCapacity(st: St, n: number): number {
  const { w } = st;
  let evicted = 0;
  while (w.entities.length + n > LIMITS.MAX_ENTITIES && w.entities.length > 0) {
    const idx = w.entities.findIndex((e) => !e.tags?.includes("course"));
    w.entities.splice(idx >= 0 ? idx : 0, 1);
    evicted++;
  }
  if (evicted) {
    const alive = new Set(w.entities.map((e) => e.id));
    for (const k of Object.keys(w.refs)) w.refs[k] = w.refs[k].filter((id) => alive.has(id));
  }
  return evicted;
}

function pushRef(st: St, id: string) {
  const key = st.ctx.playerId;
  const arr = st.w.refs[key] ?? [];
  arr.unshift(id);
  st.w.refs[key] = arr.slice(0, 12);
}

function makeEntity(st: St, kind: string, over: Partial<WorldEntity> & { x: number; y: number }): WorldEntity {
  const entry = CATALOG[kind] ?? CATALOG.mystery;
  const { w, ctx } = st;
  const id = `e${++w.counter}`;
  const ttl = ctx.ruleFire ? 2 * 60 * 1000 : entry.category === "structure" ? LIMITS.STRUCTURE_TTL_MS : LIMITS.ENTITY_TTL_MS;
  const e: WorldEntity = {
    id, kind: entry.key, category: entry.category, label: entry.names[ctx.lang === "pt" ? 0 : ctx.lang === "en" ? 1 : 2], z: entry.hover ?? 0,
    scale: entry.scale, color: entry.color, material: "", components: [], abilities: (entry.abilities ?? []).map((a) => ({ name: a, until: null })),
    behavior: entry.behavior ?? "idle", owner: ctx.playerId, ownerName: ctx.playerName.slice(0, 20), createdAt: ctx.now, expiresAt: ctx.now + ttl, seed: Math.floor(st.rng() * 2 ** 31),
    ...over,
  };
  e.scale = clamp(e.scale, LIMITS.MIN_SCALE, LIMITS.MAX_SCALE);
  w.entities.push(e);
  st.discoveries.add(`entity:${entry.key}`);
  return e;
}

function resolveTargets(st: St, target: string | undefined): Target[] {
  const { w, ctx } = st;
  if (!target) throw new OpError("no_target");
  const byId = (id: string) => w.entities.find((e) => e.id === id);
  let out: Target[] = [];
  if (target.startsWith("$")) {
    const ids = st.opEnts.get(target.slice(1)) ?? [];
    out = ids.map(byId).filter((e): e is WorldEntity => !!e).map((e) => ({ kind: "entity" as const, e }));
  } else if (target === "@player") out = [{ kind: "player", p: ensurePlayer(st) }];
  else if (target === "@everyone") {
    ensurePlayer(st);
    out = Object.values(w.players).map((p) => ({ kind: "player" as const, p }));
  } else if (target === "@all") out = w.entities.map((e) => ({ kind: "entity" as const, e }));
  else if (target.startsWith("@all:")) {
    const k = target.slice(5);
    out = w.entities.filter((e) => (k === "structure" ? e.category === "structure" && !e.tags?.includes("course") : e.kind === k)).map((e) => ({ kind: "entity" as const, e }));
  } else if (target.startsWith("@kind:")) {
    const k = target.slice(6);
    const mine = [...w.entities].reverse().find((e) => e.kind === k && e.owner === ctx.playerId);
    const any = mine ?? [...w.entities].reverse().find((e) => e.kind === k);
    out = any ? [{ kind: "entity", e: any }] : [];
  } else if (target === "@last") {
    const refs = [...(w.refs[ctx.playerId] ?? [])];
    for (const id of refs) {
      const e = byId(id);
      if (e) { out = [{ kind: "entity", e }]; break; }
    }
    if (!out.length) {
      const mine = [...w.entities].reverse().find((e) => e.owner === ctx.playerId && !e.tags?.includes("course"));
      if (mine) out = [{ kind: "entity", e: mine }];
    }
  }
  if (!out.length) throw new OpError("no_target");
  return out;
}

function mut(t: Target): Mutable {
  return t.kind === "entity" ? t.e : t.p;
}
function tname(t: Target, lang: Lang): string {
  return t.kind === "entity" ? t.e.label : lang === "pt" ? "você" : lang === "en" ? "you" : "tú";
}

function applyScale(t: Target, op: Operation) {
  const p = op.parameters;
  const m = mut(t);
  const entry = t.kind === "entity" ? CATALOG[t.e.kind] : null;
  const base = entry?.scale ?? 1;
  const max = t.kind === "player" ? 6 : LIMITS.MAX_SCALE;
  const min = t.kind === "player" ? 0.3 : LIMITS.MIN_SCALE;
  if (typeof p.scale === "number") m.scale = clamp(base * p.scale, min, max);
  if (typeof p.scaleMultiplier === "number") m.scale = clamp(m.scale * p.scaleMultiplier, min, max);
}

type Handler = (st: St, op: Operation) => { msg: string; created?: string[] };

const HANDLERS: Record<ActionName, Handler> = {
  spawn_entity(st, op) {
    const p = op.parameters;
    const kind = String(p.entity);
    const entry = CATALOG[kind];
    const qty = clamp(Number(p.quantity ?? 1), 1, LIMITS.MAX_QUANTITY);
    const anchor = op.target ? resolveTargets(st, op.target)[0] : null;
    const anchorPos = anchor && anchor.kind === "entity" ? { x: anchor.e.x, y: anchor.e.y } : null;
    const ev = ensureCapacity(st, qty);
    if (ev) st.notes.push(say(st.ctx.lang, "n_evicted", { n: ev }));
    if (st.ctx.ruleFire && st.w.entities.length >= LIMITS.MAX_ENTITIES - 10) throw new OpError("limit");
    const created: string[] = [];
    for (let i = 0; i < qty; i++) {
      const spot = findSpot(st, anchorPos, anchorPos ? 4 : 5, anchorPos ? 9 : 11 + Math.min(10, qty), entry.scale);
      const label = kind === "mystery" ? String(p.label ?? "???") : undefined;
      const behavior = typeof p.behavior === "string" ? p.behavior : undefined;
      const e = makeEntity(st, kind, {
        x: spot.x, y: spot.y,
        scale: entry.scale * Number(p.scale ?? 1),
        ...(typeof p.color === "string" ? { color: p.color } : kind === "mystery" ? { color: PALETTE[hashString(label ?? "") % PALETTE.length] } : {}),
        ...(typeof p.material === "string" ? { material: p.material, color: typeof p.color === "string" ? p.color : MATERIALS[p.material]?.color ?? entry.color } : {}),
        ...(label ? { label } : {}),
        ...(behavior ? { behavior } : {}),
        ...(anchor && anchor.kind === "entity" ? { anchor: anchor.e.id } : {}),
      });
      if (e.behavior === "follow") e.followId = st.ctx.playerId;
      created.push(e.id);
      pushRef(st, e.id);
    }
    return { msg: say(st.ctx.lang, "spawned", { n: qty, name: kind === "mystery" ? String(p.label) : entry.names[st.ctx.lang === "pt" ? 0 : st.ctx.lang === "en" ? 1 : 2] }), created };
  },

  build_structure(st, op) {
    const p = op.parameters;
    const kind = String(p.structure);
    const entry = CATALOG[kind];
    const qty = clamp(Number(p.quantity ?? 1), 1, 6);
    const floating = p.floating === true;
    const created: string[] = [];
    const mat = typeof p.material === "string" ? p.material : "";
    const baseColor = typeof p.color === "string" ? p.color : mat ? MATERIALS[mat].color : undefined;
    const lang = st.ctx.lang;
    if (kind === "city") {
      const n = 9;
      ensureCapacity(st, n);
      const c = findSpot(st, null, 14, 18, 14);
      const cx = clamp(c.x, -26, 26);
      const cy = clamp(c.y, -26, 26);
      for (let i = 0; i < n; i++) {
        const gx = (i % 3) - 1;
        const gy = Math.floor(i / 3) - 1;
        const floors = 3 + Math.floor(st.rng() * 11);
        const kindB = floors > 9 ? "skyscraper" : "building";
        const e = makeEntity(st, kindB, {
          x: cx + gx * 8.5, y: cy + gy * 8.5, z: floating ? 7 : 0, floors, floating, scale: 1,
          color: baseColor ?? PALETTE[Math.floor(st.rng() * PALETTE.length)], material: mat, tags: ["city"],
        });
        created.push(e.id);
      }
      pushRef(st, created[created.length - 1]);
      return { msg: say(lang, "built_city", { n }), created };
    }
    const ev = ensureCapacity(st, qty);
    if (ev) st.notes.push(say(lang, "n_evicted", { n: ev }));
    for (let i = 0; i < qty; i++) {
      const size = (entry.shape === "castle" ? 6 : entry.shape === "stadium" || entry.shape === "park" ? 7 : 3) * Number(p.scale ?? 1);
      const spot = findSpot(st, null, 9 + size * 0.5, 15 + size, size);
      const floors = typeof p.floors === "number" ? p.floors : entry.floors;
      const e = makeEntity(st, kind, {
        x: spot.x, y: spot.y, z: floating ? (entry.hover ?? 7) : entry.hover ?? 0, floors, floating,
        towers: typeof p.towers === "number" ? p.towers : entry.shape === "castle" ? 4 : undefined,
        rings: kind === "planet" ? p.rings === true || st.rng() < 0.5 : undefined,
        scale: Number(p.scale ?? 1), material: mat, ...(baseColor ? { color: baseColor } : { color: kind === "planet" ? PALETTE[Math.floor(st.rng() * 3) + 1] : entry.color }),
      });
      created.push(e.id);
      pushRef(st, e.id);
    }
    return { msg: say(lang, "built", { name: entry.names[lang === "pt" ? 0 : lang === "en" ? 1 : 2] }), created };
  },

  modify_entity(st, op) {
    const targets = resolveTargets(st, op.target);
    const p = op.parameters;
    for (const t of targets) {
      applyScale(t, op);
      const m = mut(t);
      if (typeof p.material === "string") {
        m.material = p.material;
        m.color = typeof p.color === "string" ? p.color : MATERIALS[p.material]?.color ?? m.color;
        st.discoveries.add(`material:${p.material}`);
      } else if (typeof p.color === "string") m.color = p.color;
      if (t.kind === "entity") pushRef(st, t.e.id);
    }
    return { msg: say(st.ctx.lang, "modified", { name: tname(targets[0], st.ctx.lang) + (targets.length > 1 ? ` (+${targets.length - 1})` : "") }) };
  },

  transform_entity(st, op) {
    const into = String(op.parameters.into);
    const entry = CATALOG[into];
    const targets = resolveTargets(st, op.target);
    const lang = st.ctx.lang;
    const toName = entry.names[lang === "pt" ? 0 : lang === "en" ? 1 : 2];
    let from = "";
    for (const t of targets) {
      if (t.kind === "player") {
        t.p.form = into;
        t.p.formUntil = st.ctx.now + 10 * 60 * 1000;
        for (const a of entry.abilities ?? []) t.p.abilities.push({ name: a, until: st.ctx.now + 180 * 1000 });
        from = tname(t, lang);
        st.discoveries.add(`form:${into}`);
      } else {
        const old = CATALOG[t.e.kind] ?? CATALOG.mystery;
        from = t.e.label;
        const ratio = t.e.scale / old.scale;
        t.e.kind = into;
        t.e.category = entry.category;
        t.e.label = toName;
        t.e.scale = clamp(entry.scale * ratio, LIMITS.MIN_SCALE, LIMITS.MAX_SCALE);
        if (!t.e.material) t.e.color = entry.color;
        for (const a of entry.abilities ?? []) if (!t.e.abilities.some((x) => x.name === a)) t.e.abilities.push({ name: a, until: null });
        if (t.e.z < (entry.hover ?? 0)) t.e.z = entry.hover ?? 0;
        pushRef(st, t.e.id);
        st.discoveries.add(`entity:${into}`);
      }
    }
    return targets[0].kind === "player" ? { msg: say(lang, "you_transformed", { to: toName }) } : { msg: say(lang, "transformed", { from, to: toName }) };
  },

  attach_component(st, op) {
    const comp = String(op.parameters.component);
    const targets = resolveTargets(st, op.target);
    for (const t of targets) {
      const m = mut(t);
      if (!m.components.includes(comp)) {
        if (m.components.length >= 6) throw new OpError("limit");
        m.components.push(comp);
      }
      if (t.kind === "entity") {
        if (comp === "emitter" && typeof op.parameters.emits === "string") t.e.emits = op.parameters.emits;
        if (comp === "vendor" && typeof op.parameters.wares === "string") t.e.wares = op.parameters.wares;
      }
    }
    st.discoveries.add(`component:${comp}`);
    return { msg: say(st.ctx.lang, "attached", { what: term(st.ctx.lang, "component", comp), name: tname(targets[0], st.ctx.lang) }) };
  },

  grant_ability(st, op) {
    const ab = String(op.parameters.ability);
    const targets = resolveTargets(st, op.target);
    const dur = typeof op.parameters.duration === "number" ? op.parameters.duration : 120;
    let applied = 0;
    for (const t of targets) {
      if (t.kind === "entity" && t.e.category === "structure") continue;
      const m = mut(t);
      const until = t.kind === "player" ? st.ctx.now + dur * 1000 : null;
      m.abilities = m.abilities.filter((a) => a.name !== ab);
      m.abilities.push({ name: ab, until });
      applied++;
    }
    if (!applied) throw new OpError("unsupported_target");
    st.discoveries.add(`ability:${ab}`);
    const forTxt = targets[0].kind === "player" ? ` (${dur}s)` : "";
    return { msg: say(st.ctx.lang, "ability", { what: term(st.ctx.lang, "ability", ab), for: forTxt }) };
  },

  set_behavior(st, op) {
    const b = String(op.parameters.behavior);
    const targets = resolveTargets(st, op.target);
    let n = 0;
    for (const t of targets) {
      if (t.kind !== "entity") continue;
      t.e.behavior = b;
      if (b === "follow") t.e.followId = st.ctx.playerId;
      n++;
    }
    if (!n) throw new OpError("unsupported_target");
    return { msg: say(st.ctx.lang, "behavior", { name: tname(targets[0], st.ctx.lang) + (n > 1 ? ` (+${n - 1})` : ""), what: term(st.ctx.lang, "behavior", b) }) };
  },

  set_weather(st, op) {
    const p = op.parameters;
    const weather = String(p.weather);
    const dur = typeof p.duration === "number" ? p.duration : 90;
    st.w.weather = weather;
    st.w.weatherObject = typeof p.object === "string" ? p.object : null;
    st.w.weatherUntil = weather === "clear" ? null : st.ctx.now + dur * 1000;
    st.discoveries.add(`weather:${weather}`);
    if (st.w.weatherObject) {
      const obj = CATALOG[st.w.weatherObject];
      st.discoveries.add(`entity:${obj.key}`);
      return { msg: say(st.ctx.lang, "weather_obj", { what: obj.names[st.ctx.lang === "pt" ? 0 : st.ctx.lang === "en" ? 1 : 2] }) };
    }
    return { msg: say(st.ctx.lang, "weather", { what: term(st.ctx.lang, "weather", weather) }) };
  },

  trigger_disaster(st, op) {
    const p = op.parameters;
    const kind = String(p.disaster);
    const dur = typeof p.duration === "number" ? p.duration : 25;
    while (st.w.disasters.length >= LIMITS.MAX_DISASTERS) st.w.disasters.shift();
    const a = st.rng() * Math.PI * 2;
    st.w.disasters.push({
      id: `d${++st.w.counter}`, kind, startedAt: st.ctx.now, endsAt: st.ctx.now + dur * 1000, intensity: typeof p.intensity === "number" ? p.intensity : 0.7,
      x: clamp(st.ctx.playerPos.x + Math.cos(a) * 16, -30, 30), y: clamp(st.ctx.playerPos.y + Math.sin(a) * 16, -30, 30),
    });
    st.discoveries.add(`disaster:${kind}`);
    return { msg: say(st.ctx.lang, "disaster", { what: term(st.ctx.lang, "disaster", kind), s: dur }) };
  },

  set_gravity(st, op) {
    const v = Number(op.parameters.value);
    const dur = typeof op.parameters.duration === "number" ? op.parameters.duration : 120;
    st.w.gravity = v;
    st.w.gravityUntil = v === MAP_META[st.w.map].gravity ? null : st.ctx.now + dur * 1000;
    st.discoveries.add("physics:gravity");
    return { msg: say(st.ctx.lang, "gravity", { v: v.toFixed(1), s: dur }) };
  },

  set_time(st, op) {
    const t = String(op.parameters.time) as WorldState["time"];
    const dur = typeof op.parameters.duration === "number" ? op.parameters.duration : 150;
    st.w.time = t;
    st.w.timeUntil = st.ctx.now + dur * 1000;
    return { msg: say(st.ctx.lang, "time", { what: term(st.ctx.lang, "time", t) }) };
  },

  transform_ground(st, op) {
    const p = op.parameters;
    const mat = typeof p.material === "string" ? p.material : "";
    const color = typeof p.color === "string" ? p.color : mat ? MATERIALS[mat].color : st.w.ground.color;
    st.w.ground = { material: mat || st.w.ground.material, color: color === "rainbow" ? "#FF8FC7" : color };
    if (mat) st.discoveries.add(`material:${mat}`);
    if (p.scope === "world" || p.scope === "all") {
      for (const e of st.w.entities) {
        if (e.tags?.includes("course")) continue;
        if (p.scope === "world" && e.category !== "structure") continue;
        if (mat) e.material = mat;
        e.color = color;
      }
    }
    const what = mat ? term(st.ctx.lang, "material", mat) : color;
    return { msg: say(st.ctx.lang, p.scope === "ground" ? "ground" : "world", { what }) };
  },

  create_rule(st, op) {
    const p = op.parameters;
    const { w, ctx } = st;
    if (w.rules.length >= LIMITS.MAX_RULES || w.rules.filter((r) => r.owner === ctx.playerId).length >= 3) throw new OpError("rules_full");
    const trigger = p.trigger === "interval" ? { type: "interval" as const, seconds: Number(p.seconds ?? 10) }
      : p.trigger === "weather" ? { type: "weather" as const, weather: String(p.onWeather ?? "rain") }
      : p.trigger === "disaster" ? { type: "disaster" as const } : { type: "jump" as const };
    const rule: Rule = {
      id: `r${++w.counter}`, owner: ctx.playerId, ownerName: ctx.playerName.slice(0, 20), text: ctx.text.slice(0, 120), trigger,
      action: {
        then: p.then as Rule["action"]["then"], entity: p.entity as string | undefined, quantity: typeof p.quantity === "number" ? p.quantity : 1,
        weather: p.weather as string | undefined, effect: p.effect as string | undefined, ability: p.ability as string | undefined, everyone: p.everyone === true,
      },
      cooldownMs: trigger.type === "interval" ? trigger.seconds * 1000 : trigger.type === "jump" ? 3000 : 12000,
      lastFired: 0, fired: 0, maxFires: 30, expiresAt: ctx.now + 15 * 60 * 1000,
    };
    w.rules.push(rule);
    st.discoveries.add("rule:create");
    const lang = ctx.lang;
    const trig = term(lang, "trigger", trigger.type).replace("{s}", String((trigger as { seconds?: number }).seconds ?? ""));
    return { msg: say(lang, "rule", { what: `${trig}.` }) };
  },

  remove_entity(st, op) {
    const targets = resolveTargets(st, op.target);
    let n = 0;
    let denied = 0;
    for (const t of targets) {
      if (t.kind !== "entity") continue;
      if (t.e.owner !== st.ctx.playerId && !st.ctx.canGlobalReset) { denied++; continue; }
      st.w.entities = st.w.entities.filter((e) => e.id !== t.e.id);
      n++;
    }
    if (!n && denied) throw new OpError("not_owner");
    if (!n) throw new OpError("unsupported_target");
    return { msg: say(st.ctx.lang, "removed", { n }) };
  },

  clear_world(st) {
    const { w, ctx } = st;
    const before = w.entities.length;
    if (ctx.canGlobalReset) {
      w.entities = [];
      w.rules = [];
      w.disasters = [];
      w.refs = {};
      w.course = null;
      w.weather = "clear"; w.weatherObject = null; w.weatherUntil = null;
      w.gravity = MAP_META[w.map].gravity; w.gravityUntil = null;
      w.ground = { ...MAP_META[w.map].ground };
      w.time = "auto"; w.timeUntil = null;
      if (before >= 8) st.discoveries.add("secret:the_nothing");
      return { msg: say(ctx.lang, "cleared_all") };
    }
    w.entities = w.entities.filter((e) => e.owner !== ctx.playerId);
    w.rules = w.rules.filter((r) => r.owner !== ctx.playerId);
    w.refs[ctx.playerId] = [];
    return { msg: say(ctx.lang, "cleared") };
  },

  undo(st) {
    const { w, ctx } = st;
    const snap = w.snapshots[w.snapshots.length - 1];
    if (!snap) throw new OpError("nothing_undo");
    if (snap.by !== ctx.playerId && !ctx.canGlobalReset) throw new OpError("undo_others");
    w.snapshots.pop();
    const keep = { players: w.players, counter: w.counter, fx: w.fx, secrets: w.secrets, events: w.events, snapshots: w.snapshots, hostId: w.hostId };
    const restored = structuredClone(snap.state);
    Object.assign(w, restored, keep);
    return { msg: say(ctx.lang, "undone", { what: snap.text.slice(0, 40) }) };
  },

  play_effect(st, op) {
    const eff = String(op.parameters.effect);
    st.w.fx.push({ id: ++st.w.counter, kind: eff, at: st.ctx.now, by: st.ctx.playerName.slice(0, 20) });
    st.w.fx = st.w.fx.slice(-6);
    st.discoveries.add(`effect:${eff}`);
    return { msg: say(st.ctx.lang, "effect", { what: term(st.ctx.lang, "effect", eff) }) };
  },

  set_map(st, op) {
    const id = String(op.parameters.map) as MapId;
    const { w, ctx } = st;
    if (!ctx.canGlobalReset) throw new OpError("needs_host");
    const meta = MAP_META[id];
    w.map = id;
    w.entities = [];
    w.rules = [];
    w.disasters = [];
    w.refs = {};
    w.course = null;
    w.weather = "clear"; w.weatherObject = null; w.weatherUntil = null;
    w.gravity = meta.gravity; w.gravityUntil = null;
    w.ground = { ...meta.ground };
    w.time = "auto"; w.timeUntil = null;
    st.discoveries.add(`map:${id}`);
    return { msg: say(ctx.lang, "map", { what: meta.names[ctx.lang === "pt" ? 0 : ctx.lang === "en" ? 1 : 2] }) };
  },

  build_course(st, op) {
    const p = op.parameters;
    const { w } = st;
    const n = clamp(Number(p.platforms ?? 10), 2, 20);
    const obstacles = clamp(Number(p.obstacles ?? 0), 0, 8);
    w.entities = w.entities.filter((e) => !e.tags?.includes("course"));
    ensureCapacity(st, n + obstacles + 1);
    const cx = clamp(st.ctx.playerPos.x + 14, -18, 18);
    const cy = clamp(st.ctx.playerPos.y, -18, 18);
    const courseId = `c${++w.counter}`;
    let angle = 0;
    let r = 8;
    const created: string[] = [];
    const platforms: WorldEntity[] = [];
    for (let i = 0; i < n; i++) {
      const x = clamp(cx + Math.cos(angle) * r, -40, 40);
      const y = clamp(cy + Math.sin(angle) * r, -40, 40);
      const pl = makeEntity(st, "platform", { x, y, z: 0.6 + i * 0.55, scale: 1, color: typeof p.color === "string" ? p.color : PALETTE[i % 5], tags: ["course", courseId], behavior: "idle" });
      pl.expiresAt = st.ctx.now + 30 * 60 * 1000;
      platforms.push(pl);
      created.push(pl.id);
      angle += 6 / r;
      r += 0.45;
    }
    for (let k = 0; k < obstacles; k++) {
      const idx = 1 + Math.floor(((k + 1) * (n - 2)) / (obstacles + 1));
      const host = platforms[clamp(idx, 1, n - 2)];
      const sp = makeEntity(st, "spinner", { x: host.x, y: host.y, z: host.z + 0.9, scale: 1, tags: ["course", courseId], behavior: "spin" });
      sp.expiresAt = host.expiresAt;
      created.push(sp.id);
    }
    const last = platforms[n - 1];
    const trophy = makeEntity(st, "trophy", { x: last.x, y: last.y, z: last.z + 1.6, tags: ["course", courseId] });
    trophy.expiresAt = last.expiresAt;
    created.push(trophy.id);
    const first = platforms[0];
    w.course = { id: courseId, owner: st.ctx.playerId, startX: first.x, startY: first.y, startZ: first.z + 1, trophyId: trophy.id, createdAt: st.ctx.now };
    if (p.hazard === "lava") w.ground = { material: "lava", color: MATERIALS.lava.color };
    else if (p.hazard === "water") w.ground = { material: "water", color: MATERIALS.water.color };
    st.discoveries.add("studio:course");
    return { msg: say(st.ctx.lang, "course", { n }), created };
  },
};

function pushSnapshot(st: St, text: string) {
  const { w, ctx } = st;
  w.snapshots.push({ by: ctx.playerId, at: ctx.now, text, state: coreOf(w) });
  while (w.snapshots.length > LIMITS.MAX_SNAPSHOTS) w.snapshots.shift();
}

const SECRET_CHECKS: { id: string; test: (w: WorldState) => boolean }[] = [
  { id: "golden_universe", test: (w) => w.ground.material === "gold" && w.entities.filter((e) => e.material === "gold").length >= 3 },
  { id: "giant_reality", test: (w) => w.entities.filter((e) => e.scale >= 6 && e.category !== "structure").length >= 3 },
  { id: "inverted_world", test: (w) => w.gravity < 0 },
  { id: "reality_error", test: (w) => w.weather === "storm" && w.gravity === 0 && w.disasters.some((d) => d.kind === "blackhole") },
];

export function executePlan(plan: Plan, worldIn: WorldState, ctx: ExecCtx): ExecResult {
  const w: WorldState = structuredClone(worldIn);
  settleWorld(w, ctx.now);
  const st: St = {
    w, ctx, rng: mulberry32((w.seed ^ Math.imul(w.counter + 1, 2654435761)) >>> 0), opEnts: new Map(), discoveries: new Set(), notes: [],
  };
  ensurePlayer(st);
  if (!w.hostId) w.hostId = ctx.playerId;
  const isUndo = plan.operations.length === 1 && plan.operations[0].action === "undo";
  const entitiesBefore = w.entities.length;
  if (!isUndo && !ctx.noSnapshot) pushSnapshot(st, ctx.text);
  const results: OpResult[] = [];
  for (const op of plan.operations) {
    try {
      const r = HANDLERS[op.action](st, op);
      if (r.created) st.opEnts.set(op.id, r.created);
      results.push({ opId: op.id, action: op.action, ok: true, msg: r.msg, created: r.created });
    } catch (err) {
      if (err instanceof OpError) {
        const key = err.code === "nothing_undo" ? "e_nothing_undo" : err.code === "undo_others" ? "e_undo_others" : `e_${err.code}`;
        results.push({ opId: op.id, action: op.action, ok: false, code: err.code, msg: say(ctx.lang, key, err.vars) });
      } else {
        results.push({ opId: op.id, action: op.action, ok: false, code: "internal", msg: say(ctx.lang, "e_generic") });
      }
    }
  }
  const okCount = results.filter((r) => r.ok).length;
  if (okCount === 0) {
    // rollback: nothing succeeded, return the untouched original world
    return { world: worldIn, status: "failed", results, discoveries: [], newSecrets: [], notes: st.notes };
  }
  // secrets (originals + combination based)
  const newSecrets: string[] = [];
  if (st.discoveries.has("secret:the_nothing") && !w.secrets.includes("the_nothing")) newSecrets.push("the_nothing");
  for (const s of SECRET_CHECKS) if (!w.secrets.includes(s.id) && !newSecrets.includes(s.id) && s.test(w)) newSecrets.push(s.id);
  for (const s of newSecrets) {
    w.secrets.push(s);
    st.notes.push(say(ctx.lang, "n_secret", { what: term(ctx.lang, "secret", s) }));
    st.discoveries.add(`secret:${s}`);
  }
  void entitiesBefore;
  const status = okCount === results.length ? "done" : "partial";
  w.events.push({ at: ctx.now, by: ctx.playerName.slice(0, 20), text: ctx.text.slice(0, 80), intent: plan.intent, status });
  w.events = w.events.slice(-25);
  return { world: w, status, results, discoveries: [...st.discoveries], newSecrets, notes: st.notes };
}

/** Fires a custom rule (called when the client reports a trigger; the server re-validates everything). */
export function fireRule(worldIn: WorldState, ruleId: string, ctx: ExecCtx): ExecResult | null {
  const rule = worldIn.rules.find((r) => r.id === ruleId);
  if (!rule) return null;
  if (rule.fired >= rule.maxFires || ctx.now > rule.expiresAt) return null;
  if (ctx.now - rule.lastFired < rule.cooldownMs * 0.85) return null;
  if (rule.trigger.type === "weather" && worldIn.weather !== rule.trigger.weather) return null;
  if (rule.trigger.type === "disaster" && worldIn.disasters.length === 0) return null;
  const a = rule.action;
  const op: Operation =
    a.then === "spawn_entity" ? { id: "r1", action: "spawn_entity", parameters: { entity: a.entity, quantity: a.quantity ?? 1 } }
    : a.then === "set_weather" ? { id: "r1", action: "set_weather", parameters: { weather: a.weather, duration: 30 } }
    : a.then === "play_effect" ? { id: "r1", action: "play_effect", parameters: { effect: a.effect } }
    : { id: "r1", action: "grant_ability", target: a.everyone ? "@everyone" : "@player", parameters: { ability: a.ability, duration: 20 } };
  const plan: Plan = { version: 1, intent: "rule_fire", scope: "personal", language: ctx.lang, operations: [op], notes: [], tier: "local", confidence: 1 };
  const res = executePlan(plan, worldIn, { ...ctx, noSnapshot: true, ruleFire: true, text: rule.text });
  if (res.status === "failed") return null;
  const r = res.world.rules.find((x) => x.id === ruleId);
  if (r) {
    r.lastFired = ctx.now;
    r.fired++;
  }
  res.world.events.pop();
  return res;
}

/** Reality Studio: collecting the trophy at the end of a generated course. */
export function collectTrophy(worldIn: WorldState, entityId: string, ctx: ExecCtx): { world: WorldState; ok: boolean } {
  const c = worldIn.course;
  if (!c || c.trophyId !== entityId || c.winner) return { world: worldIn, ok: false };
  const t = worldIn.entities.find((e) => e.id === entityId);
  if (!t) return { world: worldIn, ok: false };
  const dx = t.x - ctx.playerPos.x;
  const dy = t.y - ctx.playerPos.y;
  if (dx * dx + dy * dy > 8 * 8) return { world: worldIn, ok: false };
  const w = structuredClone(worldIn);
  w.course!.winner = ctx.playerName.slice(0, 20);
  w.entities = w.entities.filter((e) => e.id !== entityId);
  w.fx.push({ id: ++w.counter, kind: "fireworks", at: ctx.now, by: ctx.playerName.slice(0, 20) });
  w.fx = w.fx.slice(-6);
  w.events.push({ at: ctx.now, by: ctx.playerName.slice(0, 20), text: "🏆", intent: "course_win", status: "done" });
  w.events = w.events.slice(-25);
  return { world: w, ok: true };
}

export const ALL_ENTITY_KEYS = ENTITIES.map((e) => e.key);
