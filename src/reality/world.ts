import { MAP_META } from "./catalog";
import { LIMITS, type MapId, type WorldState, type WorldCore } from "./types";

export function createWorld(map: MapId, hostId: string, seed = Math.floor(Math.random() * 2 ** 31)): WorldState {
  const meta = MAP_META[map];
  return {
    v: 1,
    seed,
    map,
    hostId,
    time: "auto",
    timeUntil: null,
    weather: "clear",
    weatherObject: null,
    weatherUntil: null,
    gravity: meta.gravity,
    gravityUntil: null,
    ground: { ...meta.ground },
    entities: [],
    players: {},
    rules: [],
    disasters: [],
    fx: [],
    refs: {},
    counter: 0,
    secrets: [],
    course: null,
    events: [],
    snapshots: [],
  };
}

/** Lazy cleanup: expiry of entities, abilities, disasters, weather, gravity and rules. Returns true if something changed. */
export function settleWorld(w: WorldState, now: number): boolean {
  let changed = false;
  const before = w.entities.length;
  w.entities = w.entities.filter((e) => e.expiresAt > now);
  if (w.entities.length !== before) {
    changed = true;
    const alive = new Set(w.entities.map((e) => e.id));
    for (const k of Object.keys(w.refs)) w.refs[k] = w.refs[k].filter((id) => alive.has(id));
    if (w.course && !alive.has(w.course.trophyId) && !w.course.winner) w.course = null;
  }
  for (const e of w.entities) {
    const n = e.abilities.length;
    e.abilities = e.abilities.filter((a) => a.until === null || a.until > now);
    if (e.abilities.length !== n) changed = true;
  }
  const dn = w.disasters.length;
  w.disasters = w.disasters.filter((d) => d.endsAt > now);
  if (dn !== w.disasters.length) changed = true;
  if (w.weatherUntil !== null && w.weatherUntil <= now) {
    w.weather = "clear";
    w.weatherObject = null;
    w.weatherUntil = null;
    changed = true;
  }
  if (w.gravityUntil !== null && w.gravityUntil <= now) {
    w.gravity = MAP_META[w.map].gravity;
    w.gravityUntil = null;
    changed = true;
  }
  if (w.timeUntil !== null && w.timeUntil <= now) {
    w.time = "auto";
    w.timeUntil = null;
    changed = true;
  }
  const rn = w.rules.length;
  w.rules = w.rules.filter((r) => r.expiresAt > now && r.fired < r.maxFires);
  if (rn !== w.rules.length) changed = true;
  for (const id of Object.keys(w.players)) {
    const p = w.players[id];
    const an = p.abilities.length;
    p.abilities = p.abilities.filter((a) => a.until === null || a.until > now);
    if (p.abilities.length !== an) changed = true;
    if (p.formUntil !== null && p.formUntil <= now) {
      p.form = null;
      p.formUntil = null;
      changed = true;
    }
    if (now - p.updatedAt > 2 * 60 * 60 * 1000) {
      delete w.players[id];
      changed = true;
    }
  }
  if (w.entities.length > LIMITS.MAX_ENTITIES) {
    w.entities = w.entities.slice(w.entities.length - LIMITS.MAX_ENTITIES);
    changed = true;
  }
  return changed;
}

export function coreOf(w: WorldState): WorldCore {
  const { snapshots: _s, events: _e, ...core } = structuredClone(w);
  void _s;
  void _e;
  return core;
}

/** What clients receive: no snapshots (they can be large and are server-only). */
export function publicView(w: WorldState): Omit<WorldState, "snapshots"> & { undoable: boolean } {
  const { snapshots, ...rest } = w;
  return { ...rest, undoable: snapshots.length > 0 };
}
