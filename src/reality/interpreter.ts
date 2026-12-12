import {
  CATALOG, COLORS, LEX_PHRASES, LEX_SINGLE, LEX_VOCAB, MAP_META, SIZES, type LexEntry,
} from "./catalog";
import { STOPWORDS, detectLanguage, osa, parseNumber, singularCandidates, sortedLetters, tokenize } from "./text";
import { sanitizeLabel } from "./safety";
import { ENGINE_VERSION, PLAN_VERSION, type ActionName, type Lang, type MapId, type Operation, type Plan, type Scope } from "./types";

/**
 * Local interpreter (tier 1): LanguageInterpreter + IntentClassifier + EntityResolver in one deterministic pipeline.
 * Handles pt/en/es, typos (damerau-levenshtein), plurals, pronouns, quantities, sequences and rules.
 */

interface Match { idx: number; len: number; entry: LexEntry; plural: boolean }

const lookupCache = new Map<string, { entries: LexEntry[]; plural: boolean } | null>();

export function lookupWord(tok: string): { entries: LexEntry[]; plural: boolean } | null {
  if (lookupCache.has(tok)) return lookupCache.get(tok) ?? null;
  const res = lookupUncached(tok);
  lookupCache.set(tok, res);
  return res;
}

function lookupUncached(tok: string): { entries: LexEntry[]; plural: boolean } | null {
  if (/^\d+$/.test(tok) || tok === ",") return null;
  const exact = LEX_SINGLE.get(tok);
  if (exact) return { entries: exact, plural: false };
  for (const c of singularCandidates(tok)) {
    const hit = LEX_SINGLE.get(c);
    if (hit) return { entries: hit, plural: true };
  }
  if (tok.length < 4 || STOPWORDS.has(tok)) return null;
  const collapsed = tok.replace(/(.)\1+/g, "$1");
  if (collapsed !== tok) {
    const hit = LEX_SINGLE.get(collapsed);
    if (hit) return { entries: hit, plural: false };
    for (const c of singularCandidates(collapsed)) {
      const h2 = LEX_SINGLE.get(c);
      if (h2) return { entries: h2, plural: true };
    }
  }
  let best = 3;
  let bestWords: string[] = [];
  for (const v of LEX_VOCAB) {
    if (v.length < 4) continue;
    const d = osa(tok, v);
    if (d > 2 || d === 0) continue;
    let ok = false;
    if (tok.length === 4 || v.length === 4) ok = d === 1 && sortedLetters(tok) === sortedLetters(v);
    else if (Math.min(tok.length, v.length) >= 8) ok = d <= 2;
    else if (Math.min(tok.length, v.length) >= 5) ok = d <= 1;
    if (!ok) continue;
    if (d < best) {
      best = d;
      bestWords = [v];
    } else if (d === best) bestWords.push(v);
  }
  if (!bestWords.length) return null;
  const first = LEX_SINGLE.get(bestWords[0]);
  if (!first) return null;
  const sig = (l: LexEntry[]) => l.map((x) => x.type + x.key).sort().join("|");
  const s0 = sig(first);
  for (const w of bestWords.slice(1)) {
    const l = LEX_SINGLE.get(w);
    if (!l || sig(l) !== s0) return null; // ambiguous typo, refuse to guess
  }
  return { entries: first, plural: false };
}

function scan(tokens: string[]): Match[] {
  const out: Match[] = [];
  let i = 0;
  while (i < tokens.length) {
    if (tokens[i] === ",") {
      i++;
      continue;
    }
    let done = false;
    for (const L of [3, 2]) {
      if (i + L > tokens.length) continue;
      const ents = LEX_PHRASES.get(tokens.slice(i, i + L).join(" "));
      if (ents) {
        for (const en of ents) out.push({ idx: i, len: L, entry: en, plural: false });
        i += L;
        done = true;
        break;
      }
    }
    if (done) continue;
    const r = lookupWord(tokens[i]);
    if (r) for (const en of r.entries) out.push({ idx: i, len: 1, entry: en, plural: r.plural });
    i++;
  }
  return out;
}

type Role = "primary" | "ware" | "emit" | "guard";
interface F {
  tokens: string[];
  entities: { key: string; idx: number; plural: boolean; role: Role }[];
  colors: string[];
  materials: string[];
  sizes: string[];
  comps: string[];
  behaviors: string[];
  abilities: string[];
  weather: string[];
  disasters: string[];
  times: string[];
  maps: { key: string; idx: number }[];
  effects: string[];
  verbs: Set<string>;
  pronoun: boolean;
  self: boolean;
  all: boolean;
  last: boolean;
  ground: boolean;
  world: boolean;
  ownworld: boolean;
  floating: boolean;
  course: boolean;
  prize: boolean;
  hazard: boolean;
  units: Record<string, number>;
  unitWords: Set<string>;
  gravity: { word: boolean; low: boolean; zero: boolean; high: boolean; invert: boolean; normal: boolean };
  qty: number | null;
}

const MANY = new Set(["muitos", "muitas", "many", "lots", "several", "varios", "muchos", "muchas", "vários"]);
const FEW = new Set(["alguns", "algumas", "some", "few", "unos", "algunos", "algunas", "couple"]);

function extract(tokens: string[]): F {
  const ms = scan(tokens);
  const f: F = {
    tokens, entities: [], colors: [], materials: [], sizes: [], comps: [], behaviors: [], abilities: [], weather: [], disasters: [], times: [], maps: [], effects: [],
    verbs: new Set(), pronoun: false, self: false, all: false, last: false, ground: false, world: false, ownworld: false, floating: false, course: false, prize: false, hazard: false,
    units: {}, unitWords: new Set(), gravity: { word: false, low: false, zero: false, high: false, invert: false, normal: false }, qty: null,
  };
  const verbMs: { key: string; idx: number; len: number }[] = [];
  const unitIdx = new Set<number>();
  const groundIdx: number[] = [];
  for (const m of ms) {
    const { type, key } = m.entry;
    switch (type) {
      case "unit": {
        f.unitWords.add(key);
        const n = parseNumber(tokens[m.idx - 1]);
        if (n !== null) {
          f.units[key] = n;
          unitIdx.add(m.idx);
        }
        break;
      }
      case "color": if (!f.colors.includes(key)) f.colors.push(key); break;
      case "material": if (!f.materials.includes(key)) f.materials.push(key); break;
      case "size": f.sizes.push(key); break;
      case "component": if (!f.comps.includes(key)) f.comps.push(key); break;
      case "behavior": if (!f.behaviors.includes(key)) f.behaviors.push(key); break;
      case "ability": if (!f.abilities.includes(key)) f.abilities.push(key); break;
      case "weather": if (!f.weather.includes(key)) f.weather.push(key); break;
      case "disaster": if (!f.disasters.includes(key)) f.disasters.push(key); break;
      case "time": if (!f.times.includes(key)) f.times.push(key); break;
      case "map": f.maps.push({ key, idx: m.idx }); break;
      case "effect": if (!f.effects.includes(key)) f.effects.push(key); break;
      case "verb": f.verbs.add(key); verbMs.push({ key, idx: m.idx, len: m.len }); break;
      case "pronoun": f.pronoun = true; break;
      case "self": f.self = true; break;
      case "all": f.all = true; break;
      case "last": f.last = true; break;
      case "ground": groundIdx.push(m.idx); break;
      case "world": f.world = true; break;
      case "ownworld": f.ownworld = true; break;
      case "modifier": f.floating = true; break;
      case "course": f.course = true; break;
      case "prize": f.prize = true; break;
      case "hazard": f.hazard = true; break;
      case "gravity": f.gravity.word = true; break;
      case "gravlow": f.gravity.low = true; break;
      case "gravzero": f.gravity.zero = true; break;
      case "gravhigh": f.gravity.high = true; break;
      case "gravinvert": f.gravity.invert = true; break;
      case "gravnormal": f.gravity.normal = true; break;
      default: break;
    }
  }
  f.ground = groundIdx.some((i) => !unitIdx.has(i));
  const seen = new Set<string>();
  for (const m of ms) {
    if (m.entry.type !== "entity" || unitIdx.has(m.idx)) continue;
    const k = `${m.idx}:${m.entry.key}`;
    if (seen.has(k)) continue;
    seen.add(k);
    let role: Role = "primary";
    for (const v of verbMs) {
      const end = v.idx + v.len;
      if (end <= m.idx && m.idx - end <= 3) {
        if (v.key === "sell") role = "ware";
        else if (v.key === "emit") role = "emit";
        else if (v.key === "guardedby") role = "guard";
      }
    }
    f.entities.push({ key: m.entry.key, idx: m.idx, plural: m.plural, role });
  }
  f.entities.sort((a, b) => a.idx - b.idx);
  // quantity before first primary entity
  const first = f.entities.find((x) => x.role === "primary");
  if (first) f.qty = qtyFor(tokens, first.idx, first.plural);
  return f;
}

function qtyFor(tokens: string[], idx: number, plural: boolean): number | null {
  for (let k = 1; k <= 3; k++) {
    const t = tokens[idx - k];
    if (t === undefined || t === ",") break;
    const n = parseNumber(t);
    if (n !== null) return n;
    if (MANY.has(t)) return 8;
    if (FEW.has(t)) return 3;
  }
  return plural ? 3 : null;
}

class Builder {
  ops: Operation[] = [];
  n = 0;
  add(action: ActionName, parameters: Record<string, unknown>, target?: string): string {
    const id = `op${++this.n}`;
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(parameters)) if (v !== undefined && v !== null) clean[k] = v;
    this.ops.push({ id, action, parameters: clean, ...(target ? { target } : {}) });
    return id;
  }
}

interface St {
  b: Builder;
  prev?: string;
  map: MapId;
  approx: string[];
  unparsed: string[];
  notes: string[];
  inheritCreate: boolean;
  lang: Lang;
}

function colorHex(key: string | undefined): string | undefined {
  return key ? COLORS[key]?.hex : undefined;
}

function pickTarget(f: F, st: St, opts: { ability?: boolean } = {}): string {
  const primary = f.entities.find((x) => x.role === "primary");
  if (f.pronoun) return st.prev ? `$${st.prev}` : "@last";
  if (f.all) {
    if (opts.ability && !primary) return "@everyone";
    if (primary) return CATALOG[primary.key]?.category === "structure" ? "@all:structure" : `@all:${primary.key}`;
    return "@all";
  }
  if (f.last) return "@last";
  if (primary) return `@kind:${primary.key}`;
  if (f.self || f.verbs.has("want")) return "@player";
  if (st.prev) return `$${st.prev}`;
  return opts.ability ? "@player" : "@last";
}

function sizeOps(f: F): { scale?: number; scaleMultiplier?: number } {
  const s = f.sizes[f.sizes.length - 1];
  if (!s) return {};
  const def = SIZES[s];
  return def.relative ? { scaleMultiplier: def.factor } : { scale: def.factor };
}

/** Core: translate one clause into operations. Returns true when something was understood. */
function parseClause(tokens: string[], st: St): boolean {
  const f = extract(tokens);
  const b = st.b;
  const has = (v: string) => f.verbs.has(v);
  const primary = f.entities.find((x) => x.role === "primary");
  const createV = has("create") || has("want") || st.inheritCreate;
  const refMode = f.pronoun || f.all || f.last;
  const color = colorHex(f.colors[0]);

  if (has("undo")) { b.add("undo", {}); return true; }
  if (has("clear") && (f.all || f.world || !primary)) { b.add("clear_world", {}); return true; }

  // disasters
  if (f.disasters.length && !has("remove")) {
    const intensity = f.sizes.includes("giant") || f.sizes.includes("big") || f.sizes.includes("bigger") ? 1 : 0.7;
    b.add("trigger_disaster", { disaster: f.disasters[0], intensity, duration: 25 });
    return true;
  }
  // weather
  if (f.weather.length && !has("remove")) {
    const w = f.weather[0];
    if (w === "rain" && primary && primary.role === "primary" && !f.all) {
      b.add("set_weather", { weather: "rain", object: primary.key, duration: 60 });
    } else {
      b.add("set_weather", { weather: w, duration: 90 });
    }
    return true;
  }
  // gravity
  if (f.gravity.word || f.gravity.zero) {
    let value = 0.3;
    if (f.gravity.zero) value = 0;
    else if (f.gravity.invert) value = -0.4;
    else if (f.gravity.high) value = 2.5;
    else if (f.gravity.normal) value = 1;
    b.add("set_gravity", { value, duration: 120 });
    return true;
  }
  // ground / world transformation
  const wantsTransform = has("transform") || has("paint") || has("become") || has("create");
  if ((wantsTransform || (f.ground && f.materials.length)) && (f.materials.length || f.colors.length) && !has("remove")) {
    const cityTarget = primary?.key === "city" && (has("transform") || has("become"));
    if (f.ground || f.world || cityTarget || (f.all && !primary)) {
      const scope = f.all && !cityTarget ? "all" : f.ground && !f.world && !cityTarget ? "ground" : "world";
      b.add("transform_ground", { material: f.materials[0], color: f.materials.length ? undefined : color, scope });
      return true;
    }
  }
  // map change
  if (f.maps.length && (has("go") || f.ownworld)) {
    b.add("set_map", { map: f.maps[0].key });
    return true;
  }
  if (f.ownworld) { b.add("set_map", { map: "blank_reality" }); return true; }
  // time of day
  if (f.times.length && !primary) {
    b.add("set_time", { time: f.times[0], duration: 150 });
    return true;
  }
  // effects (party / fireworks) possibly combined with a strong map word ("party on the moon")
  if (f.effects.length && !primary) {
    const strong = f.maps.find((m) => MAP_META[m.key as MapId].strong.some((w) => tokens.includes(w)));
    if (strong) b.add("set_map", { map: strong.key });
    b.add("play_effect", { effect: f.effects[0] });
    return true;
  }
  // courses / Reality Studio
  const hasRace = f.behaviors.includes("race");
  if (f.course || f.unitWords.has("platforms") && (f.units.platforms || !primary || primary.key === "platform") || (hasRace && !primary)) {
    const platforms = Math.min(20, Math.max(2, f.units.platforms ?? 10));
    const obstacles = f.units.obstacles ?? (f.unitWords.has("obstacles") ? 3 : 0);
    const hazard = f.materials.includes("lava") || f.hazard ? "lava" : f.materials.includes("water") ? "water" : "none";
    b.add("build_course", { platforms, obstacles: Math.min(8, obstacles), hazard, prize: true, color });
    return true;
  }
  // player self-transformation ("I want to become a dragon")
  if (primary && (has("become") || (has("transform") && f.self && !f.pronoun)) && f.entities.length === 1) {
    b.add("transform_entity", { into: primary.key }, "@player");
    return true;
  }
  // emit verb on an existing reference ("... and drops stars")
  const emitEnt = f.entities.find((x) => x.role === "emit");
  if (emitEnt && !primary) {
    b.add("attach_component", { component: "emitter", emits: emitEnt.key }, st.prev ? `$${st.prev}` : "@last");
    return true;
  }
  // spawn / build
  const spawnCandidate = primary && !refMode && !has("transform") && !has("remove") && !has("paint") && !(has("give") && f.comps.length && !has("create"));
  if (spawnCandidate && primary) {
    spawnOrBuild(f, st, primary, color);
    return true;
  }
  // remove
  if (has("remove")) {
    b.add("remove_entity", {}, pickTarget(f, st));
    return true;
  }

  // modification path on referenced objects
  const produced = modify(f, st, color);
  if (produced) return true;

  // procedural fallback for unknown nouns after a creation verb
  if (createV) {
    const noun = guessNoun(tokens);
    if (noun) {
      const label = sanitizeLabel(noun);
      if (label) {
        const id = b.add("spawn_entity", { entity: "mystery", label, quantity: 1, scale: sizeOps(f).scale ?? 1, color, behavior: "wander" });
        st.prev = id;
        st.approx.push(label);
        return true;
      }
    }
  }
  return false;
}

function guessNoun(tokens: string[]): string | null {
  const words: string[] = [];
  let started = false;
  for (const t of tokens) {
    if (t === ",") { if (words.length) break; continue; }
    const isLex = lookupWord(t);
    const isVerbLike = isLex?.entries.some((e) => e.type === "verb");
    if (!started) {
      if (isVerbLike) { started = true; continue; }
      continue;
    }
    if (STOPWORDS.has(t) || parseNumber(t) !== null || /^\d+$/.test(t)) continue;
    if (isLex && isLex.entries.some((e) => e.type !== "verb")) continue;
    if (t.length < 3) continue;
    words.push(t);
    if (words.length === 2) break;
  }
  return words.length ? words.join(" ") : null;
}

function spawnOrBuild(f: F, st: St, primary: F["entities"][number], color: string | undefined) {
  const b = st.b;
  const entry = CATALOG[primary.key];
  const mat = f.materials[0];
  const size = sizeOps(f);
  let id: string;
  if (entry.category === "structure" && entry.key !== "platform") {
    const floating = f.floating;
    const quantity = Math.min(6, Math.max(1, f.qty ?? 1));
    id = b.add("build_structure", {
      structure: entry.key,
      floors: f.units.floors,
      towers: f.units.towers,
      color,
      material: mat,
      floating,
      rings: f.comps.includes("rings") || undefined,
      scale: size.scale,
      quantity,
    });
    if (f.comps.includes("glow")) b.add("attach_component", { component: "glow" }, `$${id}`);
  } else {
    const quantity = Math.min(30, Math.max(1, f.qty ?? (f.behaviors.includes("race") ? 5 : 1)));
    const behavior = f.behaviors.find((x) => x !== "idle") ?? undefined;
    id = b.add("spawn_entity", { entity: entry.key, quantity, scale: size.scale, color, material: mat, behavior });
    for (const c of f.comps) if (c !== "rings" || entry.key === "planet") b.add("attach_component", { component: c }, `$${id}`);
  }
  for (const a of f.abilities) if (entry.category !== "structure") b.add("grant_ability", { ability: a }, `$${id}`);
  for (const ent of f.entities) {
    if (ent === primary) continue;
    if (ent.role === "emit") b.add("attach_component", { component: "emitter", emits: ent.key }, `$${id}`);
    else if (ent.role === "ware") b.add("attach_component", { component: "vendor", wares: ent.key }, `$${id}`);
    else if (ent.role === "guard" || (entry.category === "structure" && CATALOG[ent.key].category !== "structure")) {
      b.add("spawn_entity", { entity: ent.key, quantity: Math.min(6, Math.max(1, qtyFor(f.tokens, ent.idx, ent.plural) ?? 2)), behavior: "guard" }, `$${id}`);
    } else if (CATALOG[ent.key].category === "structure" && ent.key !== "platform") {
      b.add("build_structure", { structure: ent.key, quantity: 1, floating: f.floating || undefined });
    } else {
      b.add("spawn_entity", { entity: ent.key, quantity: Math.max(1, qtyFor(f.tokens, ent.idx, ent.plural) ?? 1) });
    }
  }
  if (f.verbs.has("disappear")) st.notes.push("disappear_unsupported");
  st.prev = id;
}

function modify(f: F, st: St, color: string | undefined): boolean {
  const b = st.b;
  let produced = false;
  const has = (v: string) => f.verbs.has(v);
  const entities = f.entities;
  const size = sizeOps(f);
  const hasSize = f.sizes.length > 0;
  const transformIntoEntity = (has("transform") || has("become")) && entities.length >= 1 && !f.materials.length;

  // abilities
  if (f.abilities.length) {
    const target = pickTarget(f, st, { ability: true });
    for (const a of f.abilities) b.add("grant_ability", { ability: a, duration: target === "@player" || target === "@everyone" ? 120 : undefined }, target);
    produced = true;
  }
  if (f.comps.length) {
    const target = pickTarget(f, st);
    for (const c of f.comps) {
      if (c === "emitter" || c === "vendor") continue;
      b.add("attach_component", { component: c }, target);
      produced = true;
    }
  }
  if (f.behaviors.length) {
    const target = f.entities.length === 0 && !f.pronoun && !f.all && !f.last && !st.prev ? "@last" : pickTarget(f, st);
    for (const bh of f.behaviors) b.add("set_behavior", { behavior: bh }, target);
    produced = true;
  }
  if (transformIntoEntity) {
    const into = entities[entities.length - 1];
    let target: string;
    if (entities.length >= 2) target = `@kind:${entities[0].key}`;
    else target = f.self && !f.pronoun ? "@player" : f.all ? `@all:${entities[0].key}` : pickTarget({ ...f, entities: [] }, st);
    b.add("transform_entity", { into: into.key }, target);
    produced = true;
  } else if (hasSize || f.materials.length || (f.colors.length && (has("paint") || has("transform") || has("create") || has("become") || f.pronoun || f.last))) {
    const target = pickTarget(f, st);
    const material = f.materials[0];
    b.add("modify_entity", { ...size, color: material ? undefined : color, material }, target);
    produced = true;
  }
  return produced;
}

const SENTENCE_SPLIT = /[.;!?\n]+/;
const CONJ = new Set([",", "e", "and", "y", "then", "depois", "entao", "luego", "despues", "also", "tambem", "tb"]);
const FILLER = new Set(["depois", "entao", "then", "luego", "despues", "tambem", "also", "agora", "ahora", "now"]);
const DETERMINERS = new Set(["um", "uma", "uns", "umas", "o", "a", "os", "as", "the", "an", "un", "una", "unos", "unas", "el", "la", "los", "las", "some", "algunos", "alguns"]);

function startsClause(tokens: string[], j: number, createCtx: boolean): boolean {
  const w = tokens[j];
  const hits = scan(tokens.slice(j, j + 3)).filter((m) => m.idx === 0);
  if (hits.some((m) => ["verb", "ability", "behavior", "weather", "disaster"].includes(m.entry.type) && !(m.entry.type === "verb" && ["sell", "give"].includes(m.entry.key)))) return true;
  if (hits.some((m) => m.entry.type === "verb" && m.entry.key === "give") && tokens[j + 1] && lookupWord(tokens[j + 1])?.entries.some((e) => e.type === "component")) return true;
  if (w === "me" && tokens[j + 1] && lookupWord(tokens[j + 1])?.entries.some((e) => e.type === "behavior")) return true;
  // implicit "create" inherited by a following noun phrase ("a cat and a dog")
  if (!createCtx) return false;
  for (let k = j; k < Math.min(tokens.length, j + 4); k++) {
    const t = tokens[k];
    const l = lookupWord(t);
    if (l?.entries.some((e) => e.type === "entity")) return true;
    if (DETERMINERS.has(t) || parseNumber(t) !== null || /^\d+$/.test(t)) continue;
    if (l?.entries.some((e) => e.type === "size" || e.type === "color")) continue;
    break;
  }
  return false;
}

function splitClauses(tokens: string[]): { tokens: string[]; inheritCreate: boolean }[] {
  // insert comma before "guarded by" so the guards become their own phrase
  const out: { tokens: string[]; inheritCreate: boolean }[] = [];
  let cur: string[] = [];
  const pushCur = (inherit: boolean) => {
    if (cur.length) out.push({ tokens: cur, inheritCreate: inherit });
    cur = [];
  };
  let inherit: boolean = false;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (CONJ.has(t) && cur.length) {
      let j = i + 1;
      while (j < tokens.length && (FILLER.has(tokens[j]) || (CONJ.has(tokens[j]) && tokens[j] !== ","))) j++;
      const curHasCreate: boolean = inherit || scan(cur).some((m) => m.entry.type === "verb" && (m.entry.key === "create" || m.entry.key === "want"));
      if (j < tokens.length && tokens[j] !== "," && startsClause(tokens, j, curHasCreate)) {
        const hits = scan(tokens.slice(j, j + 3)).filter((m) => m.idx === 0);
        const startsWithVerb = hits.some((m) => ["verb", "ability", "behavior", "weather", "disaster"].includes(m.entry.type));
        pushCur(inherit);
        inherit = curHasCreate && !startsWithVerb;
        i = j - 1;
        continue;
      }
    }
    cur.push(t);
  }
  pushCur(inherit);
  return out;
}

const RULE_START = new Set(["quando", "when", "whenever", "cuando", "se", "if", "si", "sempre", "every", "cada"]);

function parseRule(tokens: string[], st: St): "ok" | "unsupported" {
  const ms = scan(tokens);
  const verbAt = (key: string) => ms.find((m) => m.entry.type === "verb" && m.entry.key === key);
  let trigger: Record<string, unknown> | null = null;
  let actionStart = -1;
  const intervalLead = tokens[0] === "every" || tokens[0] === "cada" || (tokens[0] === "a" && tokens[1] === "cada");
  const unit = ms.find((m) => m.entry.type === "unit" && (m.entry.key === "seconds" || m.entry.key === "minutes"));
  if (intervalLead && unit) {
    const n = parseNumber(tokens[unit.idx - 1]);
    if (n !== null) {
      const seconds = unit.entry.key === "minutes" ? n * 60 : n;
      trigger = { trigger: "interval", seconds: Math.min(600, Math.max(5, seconds)) };
      actionStart = unit.idx + unit.len;
    }
  }
  const jump = verbAt("jump");
  if (!trigger && jump) {
    trigger = { trigger: "jump" };
    actionStart = jump.idx + jump.len;
  }
  const dis = ms.find((m) => m.entry.type === "disaster");
  const wea = ms.find((m) => m.entry.type === "weather");
  if (!trigger && dis) { trigger = { trigger: "disaster" }; actionStart = dis.idx + dis.len; }
  if (!trigger && wea && tokens.indexOf(",") !== 0) { trigger = { trigger: "weather", onWeather: wea.entry.key }; actionStart = wea.idx + wea.len; }
  if (!trigger) return "unsupported";
  const comma = tokens.indexOf(",");
  if (comma >= 0 && comma + 1 > 0) actionStart = Math.max(comma + 1, comma >= actionStart - 1 ? comma + 1 : actionStart);
  const actionTokens = tokens.slice(actionStart).filter((t) => t !== ",");
  if (!actionTokens.length) return "unsupported";
  const sub: St = { ...st, b: new Builder(), prev: undefined, inheritCreate: false };
  const handled = parseClause(actionTokens, sub);
  const op = sub.b.ops[0];
  if (!handled || !op) return "unsupported";
  const p = op.parameters;
  let thenParams: Record<string, unknown>;
  switch (op.action) {
    case "spawn_entity": thenParams = { then: "spawn_entity", entity: p.entity, quantity: Math.min(3, Number(p.quantity ?? 1)) }; break;
    case "set_weather": thenParams = { then: "set_weather", weather: p.weather }; break;
    case "play_effect": thenParams = { then: "play_effect", effect: p.effect }; break;
    case "grant_ability": thenParams = { then: "grant_ability", ability: p.ability, everyone: op.target === "@everyone" || undefined }; break;
    default: return "unsupported";
  }
  if (trigger.trigger === "weather" && thenParams.then === "set_weather") return "unsupported"; // recursion guard
  st.b.add("create_rule", { ...trigger, ...thenParams });
  return "ok";
}

export function deriveScope(ops: Operation[]): Scope {
  const global = new Set<ActionName>(["set_weather", "trigger_disaster", "set_gravity", "set_time", "transform_ground", "set_map", "clear_world", "create_rule"]);
  if (ops.some((o) => o.action === "build_course")) return "studio";
  return ops.some((o) => global.has(o.action)) ? "global" : "personal";
}

function intentOf(ops: Operation[]): string {
  if (ops.length === 1) {
    const m: Partial<Record<ActionName, string>> = {
      spawn_entity: "create_entity", build_structure: "build_structure", modify_entity: "modify_entity", transform_entity: "transform_entity",
      attach_component: "attach_component", grant_ability: "grant_ability", set_behavior: "set_behavior", set_weather: "change_weather",
      trigger_disaster: "trigger_disaster", set_gravity: "change_gravity", set_time: "change_time", transform_ground: "transform_world",
      create_rule: "create_rule", remove_entity: "remove_entity", clear_world: "clear_world", undo: "undo", play_effect: "play_effect", set_map: "change_map", build_course: "create_experience",
    };
    return m[ops[0].action] ?? "custom";
  }
  return ops.some((o) => o.action === "spawn_entity" || o.action === "build_structure") ? "create_composite_entity" : "composite";
}

export interface InterpretOutput {
  plan: Plan | null;
  confidence: number;
  language: Lang;
}

export function interpretLocal(text: string, map: MapId): InterpretOutput {
  const sentences = text.split(SENTENCE_SPLIT).map((s) => s.trim()).filter(Boolean);
  const allTokens = tokenize(text);
  const lang = detectLanguage(allTokens);
  const st: St = { b: new Builder(), map, approx: [], unparsed: [], notes: [], inheritCreate: false, lang };
  let handledAny = false;
  for (const sentence of sentences) {
    let tokens = tokenize(sentence).filter((t) => !["please", "pls", "plz", "porfavor"].includes(t));
    tokens = removePhrase(tokens, ["por", "favor"]);
    if (!tokens.length) continue;
    const first = tokens[0];
    const isRule = RULE_START.has(first) || (first === "a" && tokens[1] === "cada");
    if (isRule && (first !== "se" || tokens.length > 3)) {
      const res = parseRule(tokens, st);
      if (res === "ok") { handledAny = true; continue; }
      st.unparsed.push(sentence);
      continue;
    }
    st.prev = undefined;
    const fe = extract(tokens);
    const wholeCourse = fe.course || (fe.unitWords.has("platforms") && !!fe.units.platforms);
    const clauses = wholeCourse ? [{ tokens, inheritCreate: false }] : splitClauses(tokens);
    for (const clause of clauses) {
      st.inheritCreate = clause.inheritCreate;
      const ok = parseClause(clause.tokens, st);
      if (ok) handledAny = true;
      else st.unparsed.push(clause.tokens.join(" "));
    }
  }
  if (!handledAny || !st.b.ops.length) return { plan: null, confidence: 0, language: lang };
  const ops = st.b.ops.slice(0, 14);
  let confidence = 0.92;
  if (st.approx.length) confidence = 0.5;
  if (st.unparsed.length) confidence -= 0.2;
  const plan: Plan = {
    version: PLAN_VERSION,
    intent: intentOf(ops),
    scope: deriveScope(ops),
    language: lang,
    operations: ops,
    notes: st.notes,
    tier: "local",
    confidence,
    meta: { unparsed: st.unparsed, approximations: st.approx },
  };
  void ENGINE_VERSION;
  return { plan, confidence, language: lang };
}

function removePhrase(tokens: string[], phrase: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (phrase.every((p, k) => tokens[i + k] === p)) {
      i += phrase.length - 1;
      continue;
    }
    out.push(tokens[i]);
  }
  return out;
}
