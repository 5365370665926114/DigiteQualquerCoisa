import { CATALOG, MAP_META } from "@/reality/catalog";
import { mulberry32 } from "@/reality/text";
import { LIMITS, type MapId, type WorldEntity, type WorldState } from "@/reality/types";
import type { publicView } from "@/reality/world";

export type PublicWorld = ReturnType<typeof publicView>;
export interface OtherPlayer { id: string; name: string; x: number; y: number; z: number }
export interface Settings { reduceMotion: boolean; reduceFlashes: boolean; quality: "low" | "medium" | "high"; shake: boolean }
export interface EngineEvents {
  onJump(): void;
  onCollect(id: string): void;
  onToast(kind: "lava" | "tele" | "info", text?: string): void;
}

const TW = 16;
const TH = 8;
const ZH = 16;
const R = LIMITS.WORLD_RADIUS;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function hex(c: string): [number, number, number] {
  if (!/^#[0-9a-fA-F]{6}$/.test(c)) return [180, 180, 200];
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}
function mix(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  return `rgb(${Math.round(lerp(x[0], y[0], t))},${Math.round(lerp(x[1], y[1], t))},${Math.round(lerp(x[2], y[2], t))})`;
}
const lighten = (c: string, t: number) => mix(c, "#ffffff", t);
const darken = (c: string, t: number) => mix(c, "#0b1020", t);
function rainbowAt(t: number): string {
  return `hsl(${Math.floor((t * 360) % 360)},85%,62%)`;
}

interface Sim { x: number; y: number; z: number; rot: number; vx: number; vy: number; home: { x: number; y: number }; t: number; emit: number; spd: number }
interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; glyph?: string; color?: string; size: number; g: number }
interface Decor { kind: string; x: number; y: number; s: number; seed: number }
interface Drawable { depth: number; draw: () => void }

const OUTER: Record<MapId, string> = { reality_city: "#8CCB7A", paradise_island: "#2BA8E0", magic_kingdom: "#3E8E5A", outer_space: "#0A0D26", blank_reality: "#CFE9D6" };

function buildDecor(map: MapId): Decor[] {
  const rng = mulberry32(map.length * 7919 + 13);
  const out: Decor[] = [];
  const place = (kind: string, n: number, minR: number, maxR: number, s0 = 1, s1 = 1.4) => {
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const r = minR + rng() * (maxR - minR);
      out.push({ kind, x: clamp(Math.cos(a) * r, -R + 2, R - 2), y: clamp(Math.sin(a) * r, -R + 2, R - 2), s: s0 + rng() * (s1 - s0), seed: Math.floor(rng() * 1e6) });
    }
  };
  if (map === "reality_city") {
    place("bgbuilding", 22, 38, 43, 1, 2.2);
    place("lamp", 26, 10, 38, 1, 1);
    place("tree", 18, 12, 40);
    place("bench", 6, 9, 20, 1, 1);
  } else if (map === "paradise_island") {
    place("palm", 34, 9, 40, 0.9, 1.5);
    place("rock", 12, 10, 40, 0.7, 1.4);
    place("shell", 8, 8, 30, 1, 1);
  } else if (map === "magic_kingdom") {
    place("pine", 40, 10, 42, 1, 1.8);
    place("wall", 18, 40, 43, 1, 1);
    place("mushroom", 12, 8, 36, 1, 1.4);
  } else if (map === "outer_space") {
    place("crater", 18, 7, 40, 0.8, 2);
    place("rock", 16, 10, 40, 0.6, 1.5);
    place("antenna", 5, 14, 36, 1, 1);
  } else {
    place("tree", 10, 14, 40);
    place("rock", 6, 12, 40, 0.6, 1);
  }
  return out;
}

export class GameEngine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  world: PublicWorld | null = null;
  myId = "";
  myName = "";
  events: EngineEvents;
  settings: Settings = { reduceMotion: false, reduceFlashes: false, quality: "medium", shake: true };
  keys = new Set<string>();
  joy = { x: 0, y: 0 };
  zoomUser = 1;
  player = { x: 0, y: 0, z: 0, vz: 0, face: 1, flying: false, onGround: true, vx: 0, vy: 0, respawnCd: 0 };
  others = new Map<string, OtherPlayer & { tx: number; ty: number; tz: number }>();
  private sims = new Map<string, Sim>();
  private particles: Particle[] = [];
  private raf = 0;
  private last = 0;
  private time = 0;
  private cam = { x: 0, y: 0 };
  private decor: Decor[] = [];
  private decorMap: MapId | null = null;
  private lastFx = 0;
  private spriteCache = new Map<string, HTMLCanvasElement>();
  private rain: { x: number; y: number; v: number; g?: string }[] = [];
  private shake = 0;
  private collectCd = new Map<string, number>();
  private w = 0;
  private h = 0;
  private dpr = 1;
  private jumpHeld = false;

  constructor(canvas: HTMLCanvasElement, events: EngineEvents) {
    this.canvas = canvas;
    const c = canvas.getContext("2d");
    if (!c) throw new Error("canvas");
    this.ctx = c;
    this.events = events;
  }

  start() {
    this.last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      this.time += dt;
      this.resize();
      this.update(dt);
      this.render();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() {
    cancelAnimationFrame(this.raf);
  }

  setWorld(w: PublicWorld) {
    const first = !this.world;
    this.world = w;
    if (this.decorMap !== w.map) {
      this.decor = buildDecor(w.map);
      this.decorMap = w.map;
    }
    const ids = new Set(w.entities.map((e) => e.id));
    for (const id of [...this.sims.keys()]) if (!ids.has(id)) this.sims.delete(id);
    for (const e of w.entities) if (!this.sims.has(e.id)) this.sims.set(e.id, { x: e.x, y: e.y, z: e.z, rot: 0, vx: 0, vy: 0, home: { x: e.x, y: e.y }, t: Math.random() * 10, emit: 0, spd: 4 + ((e.seed % 100) / 100) * 4 });
    const maxFx = w.fx.reduce((m, f) => Math.max(m, f.id), 0);
    if (first) this.lastFx = maxFx;
    for (const f of w.fx) if (f.id > this.lastFx && Date.now() - f.at < 15000) this.burst(f.kind);
    this.lastFx = Math.max(this.lastFx, maxFx);
    if (w.map === "outer_space" && first) this.player.z = 0;
  }

  setOthers(list: OtherPlayer[]) {
    const ids = new Set(list.map((p) => p.id));
    for (const id of [...this.others.keys()]) if (!ids.has(id)) this.others.delete(id);
    for (const p of list) {
      const cur = this.others.get(p.id);
      if (cur) Object.assign(cur, { tx: p.x, ty: p.y, tz: p.z, name: p.name });
      else this.others.set(p.id, { ...p, tx: p.x, ty: p.y, tz: p.z });
    }
  }

  private resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.settings.quality === "low" ? 1 : 2);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w !== this.w || h !== this.h || dpr !== this.dpr) {
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
  }

  // ---------- player API ----------
  me() {
    const w = this.world;
    return w?.players[this.myId];
  }
  hasAbility(name: string): boolean {
    const now = Date.now();
    return !!this.me()?.abilities.some((a) => a.name === name && (a.until === null || a.until > now));
  }
  jump() {
    const p = this.player;
    if (this.hasAbility("flight") || Math.abs(this.world?.gravity ?? 1) < 0.05) {
      p.vz = 8;
      return;
    }
    if (p.onGround) {
      p.vz = 13 * (this.hasAbility("superjump") ? 1.8 : 1) * Math.min(1.8, Math.max(0.6, Math.sqrt(Math.max(0.15, this.world?.gravity ?? 1)) ** -1 * 0.9 + 0.25));
      p.onGround = false;
      this.events.onJump();
    }
  }
  toggleFly() {
    if (!this.hasAbility("flight")) return false;
    this.player.flying = !this.player.flying;
    return this.player.flying;
  }
  teleport() {
    if (!this.hasAbility("teleport")) return false;
    const p = this.player;
    const dx = p.vx || p.face * 1;
    const dy = p.vy || 0;
    const l = Math.hypot(dx, dy) || 1;
    this.pushBurst(p.x, p.y, p.z + 1, "#9565F5", 18);
    p.x = clamp(p.x + (dx / l) * 14, -R + 1, R - 1);
    p.y = clamp(p.y + (dy / l) * 14, -R + 1, R - 1);
    this.pushBurst(p.x, p.y, p.z + 1, "#9565F5", 18);
    return true;
  }
  respawn() {
    const c = this.world?.course;
    this.player.x = c ? c.startX : 0;
    this.player.y = c ? c.startY : 0;
    this.player.z = c ? c.startZ : 0;
    this.player.vz = 0;
  }

  // ---------- simulation ----------
  private daylight(): number {
    const w = this.world;
    if (!w) return 1;
    if (w.map === "outer_space") return 0.25;
    switch (w.time) {
      case "day": return 1;
      case "night": return 0.08;
      case "sunset": return 0.45;
      case "dawn": return 0.5;
      default: {
        const phase = ((Date.now() / 1000) % 360) / 360;
        return clamp(0.5 + 0.62 * Math.sin(phase * Math.PI * 2 - Math.PI / 2 + 1.2), 0.08, 1);
      }
    }
  }

  private update(dt: number) {
    const w = this.world;
    if (!w) return;
    const p = this.player;
    const g = w.gravity;
    // input
    let ix = (this.keys.has("d") || this.keys.has("arrowright") ? 1 : 0) - (this.keys.has("a") || this.keys.has("arrowleft") ? 1 : 0) + this.joy.x;
    let iy = (this.keys.has("s") || this.keys.has("arrowdown") ? 1 : 0) - (this.keys.has("w") || this.keys.has("arrowup") ? 1 : 0) + this.joy.y;
    const il = Math.hypot(ix, iy);
    if (il > 1) { ix /= il; iy /= il; }
    // screen-space input -> iso world axes (up = -x -y)
    const wx = ix + iy;
    const wy = iy - ix;
    const wl = Math.hypot(wx, wy) || 1;
    const speed = 9 * (this.hasAbility("speed") ? 2.2 : 1) * (this.me()?.scale && this.me()!.scale > 2 ? 1.5 : 1);
    const mag = Math.min(1, il);
    p.vx = (wx / wl) * mag;
    p.vy = (wy / wl) * mag;
    if (mag > 0.01) {
      p.x = clamp(p.x + p.vx * speed * dt, -R + 1, R - 1);
      p.y = clamp(p.y + p.vy * speed * dt, -R + 1, R - 1);
      if (Math.abs(ix) > 0.1) p.face = ix > 0 ? 1 : -1;
    }
    const jumpKey = this.keys.has(" ") || this.keys.has("space");
    if (jumpKey && !this.jumpHeld) this.jump();
    this.jumpHeld = jumpKey;
    const flying = p.flying && this.hasAbility("flight");
    if (!this.hasAbility("flight")) p.flying = false;
    const floaty = Math.abs(g) < 0.05;
    if (flying || floaty) {
      const up = jumpKey ? 1 : 0;
      const down = this.keys.has("shift") || this.keys.has("c") ? 1 : 0;
      const target = (up - down) * 7;
      p.vz = lerp(p.vz, target, Math.min(1, dt * 4));
      p.z = clamp(p.z + p.vz * dt, 0, 40);
      p.onGround = p.z <= 0.01;
    } else {
      p.vz -= 28 * g * dt;
      let nz = p.z + p.vz * dt;
      let landed = false;
      if (g > 0 && p.vz <= 0) {
        for (const e of w.entities) {
          if (e.kind !== "platform") continue;
          const half = 2.2 * e.scale;
          if (Math.abs(p.x - e.x) < half && Math.abs(p.y - e.y) < half && p.z >= e.z - 0.15 && nz <= e.z) {
            nz = e.z;
            landed = true;
            break;
          }
        }
      }
      if (nz <= 0 && g > 0) { nz = 0; landed = true; }
      if (g <= 0 && nz >= 30) { nz = 30; p.vz = 0; }
      if (landed) p.vz = 0;
      p.z = clamp(nz, 0, 40);
      p.onGround = landed;
      if (g < 0 && p.z <= 0) p.vz = 0;
    }
    // hazards
    p.respawnCd = Math.max(0, p.respawnCd - dt);
    if (w.ground.material === "lava" && p.z <= 0.05 && !flying && !this.hasAbility("shield") && p.respawnCd <= 0) {
      p.respawnCd = 1.5;
      this.events.onToast("lava");
      this.pushBurst(p.x, p.y, 0.5, "#FF5A1F", 22);
      this.respawn();
    }
    for (const e of w.entities) {
      if (e.kind === "spinner") {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        if (Math.hypot(dx, dy) < 2.8 && Math.abs(p.z - e.z) < 2.2) {
          const l = Math.hypot(dx, dy) || 1;
          p.x = clamp(p.x + (dx / l) * 3, -R, R);
          p.y = clamp(p.y + (dy / l) * 3, -R, R);
          p.vz = 8;
          p.onGround = false;
        }
      } else if (e.kind === "trophy") {
        const d = Math.hypot(p.x - e.x, p.y - e.y);
        if (d < 3 && Math.abs(p.z - e.z) < 3.5 && (this.collectCd.get(e.id) ?? 0) < this.time) {
          this.collectCd.set(e.id, this.time + 4);
          this.events.onCollect(e.id);
        }
      }
    }
    for (const d of w.disasters) {
      if (d.endsAt < Date.now()) continue;
      const dx = d.x - p.x;
      const dy = d.y - p.y;
      const dist = Math.hypot(dx, dy);
      if ((d.kind === "tornado" || d.kind === "blackhole") && dist < 12 && dist > 0.5) {
        const f = (d.kind === "blackhole" ? 3 : 1.5) * d.intensity * dt;
        p.x = clamp(p.x + (dx / dist) * f * 4 + (-dy / dist) * f * (d.kind === "tornado" ? 5 : 0), -R, R);
        p.y = clamp(p.y + (dy / dist) * f * 4 + (dx / dist) * f * (d.kind === "tornado" ? 5 : 0), -R, R);
      }
      if (d.kind === "earthquake" || d.kind === "volcano" || d.kind === "meteors") this.shake = Math.max(this.shake, 0.5 * d.intensity);
    }
    this.shake = Math.max(0, this.shake - dt * 0.8);
    // other players smoothing
    for (const o of this.others.values()) {
      o.x = lerp(o.x, o.tx, Math.min(1, dt * 8));
      o.y = lerp(o.y, o.ty, Math.min(1, dt * 8));
      o.z = lerp(o.z, o.tz, Math.min(1, dt * 8));
    }
    // entity behaviours
    const anchors = new Map<string, WorldEntity>();
    for (const e of w.entities) anchors.set(e.id, e);
    for (const e of w.entities) {
      const s = this.sims.get(e.id);
      if (!s) continue;
      s.t += dt;
      const dxp = p.x - s.x;
      const dyp = p.y - s.y;
      const dp = Math.hypot(dxp, dyp) || 1;
      const mv = (tx: number, ty: number, sp: number) => {
        const dx = tx - s.x;
        const dy = ty - s.y;
        const l = Math.hypot(dx, dy);
        if (l > 0.2) { s.x += (dx / l) * Math.min(l, sp * dt); s.y += (dy / l) * Math.min(l, sp * dt); }
      };
      let zBase = e.z;
      switch (e.behavior) {
        case "follow": if (dp > 3 + e.scale) mv(p.x, p.y, Math.max(7, s.spd + 3)); break;
        case "flee": if (dp < 9) mv(s.x - dxp, s.y - dyp, 8); break;
        case "wander": {
          if (s.t % 5 < dt) s.home = { x: clamp(s.x + (Math.random() - 0.5) * 12, -R + 2, R - 2), y: clamp(s.y + (Math.random() - 0.5) * 12, -R + 2, R - 2) };
          mv(s.home.x, s.home.y, 2.2);
          break;
        }
        case "orbit": { const a = s.t * 1.2 + e.seed; mv(p.x + Math.cos(a) * 5, p.y + Math.sin(a) * 5, 9); break; }
        case "guard": {
          const an = e.anchor ? anchors.get(e.anchor) : undefined;
          const cx = an?.x ?? s.home.x;
          const cy = an?.y ?? s.home.y;
          const a = s.t * 0.7 + (e.seed % 628) / 100;
          const rad = 5 + (an ? an.scale * 2.5 : 0);
          s.x = lerp(s.x, cx + Math.cos(a) * rad, Math.min(1, dt * 3));
          s.y = lerp(s.y, cy + Math.sin(a) * rad, Math.min(1, dt * 3));
          zBase = (an?.z ?? 0) + e.z + 2 + Math.sin(s.t * 2) * 0.6;
          break;
        }
        case "dance": zBase = e.z + Math.abs(Math.sin(s.t * 5 + e.seed)) * 0.9; s.rot = Math.sin(s.t * 5 + e.seed) * 0.25; break;
        case "race": s.x += s.spd * dt; if (s.x > R - 2) s.x = -R + 2; break;
        case "bob": zBase = e.z + Math.sin(s.t * 2 + e.seed) * 0.4; break;
        case "spin": s.rot += dt * 2.2; break;
        default: break;
      }
      if (e.abilities.some((a) => a.name === "flight") && e.behavior !== "guard") zBase += 0.4 + Math.sin(s.t * 3 + e.seed) * 0.25;
      s.z = lerp(s.z, zBase, Math.min(1, dt * 6));
      if (e.emits && this.particles.length < this.maxParticles()) {
        s.emit += dt;
        if (s.emit > 0.45) {
          s.emit = 0;
          this.particles.push({ x: s.x, y: s.y, z: s.z + e.scale, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, vz: 3, life: 1.8, max: 1.8, glyph: CATALOG[e.emits]?.glyph ?? "✨", size: 20, g: 6 });
        }
      }
      if (e.components.includes("glow") && !this.settings.reduceFlashes && Math.random() < dt * 4 && this.particles.length < this.maxParticles()) {
        this.particles.push({ x: s.x + (Math.random() - 0.5) * e.scale * 2, y: s.y + (Math.random() - 0.5) * e.scale * 2, z: s.z + Math.random() * e.scale * 2, vx: 0, vy: 0, vz: 1, life: 1, max: 1, color: "#FFE9A8", size: 3, g: 0 });
      }
    }
    // weather particles in screen space
    const wt = w.weather;
    const want = this.settings.quality === "low" ? 60 : this.settings.quality === "medium" ? 130 : 220;
    const wantN = wt === "rain" || wt === "storm" ? want : wt === "snow" ? Math.floor(want * 0.8) : 0;
    while (this.rain.length < wantN) this.rain.push({ x: Math.random() * (this.w + 200), y: -Math.random() * this.h, v: wt === "snow" ? 40 + Math.random() * 40 : 500 + Math.random() * 300, g: wt === "rain" && w.weatherObject ? CATALOG[w.weatherObject]?.glyph : undefined });
    if (this.rain.length > wantN) this.rain.length = wantN;
    for (const d of this.rain) {
      d.y += d.v * dt * (d.g ? 0.35 : 1);
      d.x += (wt === "snow" ? Math.sin(this.time + d.y * 0.01) * 20 : -120) * dt;
      if (d.y > this.h + 20) { d.y = -20; d.x = Math.random() * (this.w + 200); d.g = wt === "rain" && w.weatherObject ? CATALOG[w.weatherObject]?.glyph : undefined; }
    }
    // particles
    for (const q of this.particles) {
      q.life -= dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= q.g * dt;
      if (q.z < 0) { q.z = 0; q.vz *= -0.3; }
    }
    this.particles = this.particles.filter((q) => q.life > 0);
    // meteors visual
    for (const d of w.disasters) {
      if (d.kind === "meteors" && d.endsAt > Date.now() && Math.random() < dt * 5 * d.intensity && this.particles.length < this.maxParticles()) {
        const mx = d.x + (Math.random() - 0.5) * 30;
        const my = d.y + (Math.random() - 0.5) * 30;
        this.particles.push({ x: mx, y: my, z: 30, vx: 0, vy: 0, vz: -25, life: 1.3, max: 1.3, glyph: "☄️", size: 28, g: 0 });
      }
    }
    // camera
    const proj = this.project(p.x, p.y, 0, false);
    this.cam.x = lerp(this.cam.x, proj.x, this.settings.reduceMotion ? 1 : Math.min(1, dt * 5));
    this.cam.y = lerp(this.cam.y, proj.y, this.settings.reduceMotion ? 1 : Math.min(1, dt * 5));
  }

  private maxParticles() {
    return this.settings.quality === "low" ? 120 : this.settings.quality === "medium" ? 300 : 600;
  }

  private pushBurst(x: number, y: number, z: number, color: string, n: number) {
    for (let i = 0; i < n && this.particles.length < this.maxParticles(); i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * 6;
      this.particles.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 2 + Math.random() * 6, life: 0.8 + Math.random() * 0.6, max: 1.2, color, size: 4, g: 14 });
    }
  }

  private burst(kind: string) {
    const p = this.player;
    const colors = ["#FFD43B", "#38A8FF", "#FF5869", "#36CF83", "#9565F5", "#F5F7FC"];
    const count = this.settings.reduceFlashes ? 14 : kind === "confetti" ? 90 : 60;
    for (let i = 0; i < count && this.particles.length < this.maxParticles() + 100; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = kind === "fireworks" ? 4 + Math.random() * 10 : 1 + Math.random() * 6;
      this.particles.push({
        x: p.x + (kind === "confetti" ? (Math.random() - 0.5) * 16 : 0), y: p.y + (kind === "confetti" ? (Math.random() - 0.5) * 16 : 0), z: kind === "fireworks" ? 10 : 12 + Math.random() * 4,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: kind === "fireworks" ? Math.random() * 6 - 1 : -1, life: 1.6 + Math.random(), max: 2.5, color: colors[i % colors.length], size: kind === "confetti" ? 5 : 4, g: kind === "fireworks" ? 6 : 2,
      });
    }
  }

  // ---------- rendering ----------
  private project(x: number, y: number, z: number, withCam = true): { x: number; y: number } {
    const zoom = this.zoom();
    const sx = (x - y) * TW * zoom;
    const sy = (x + y) * TH * zoom - z * ZH * zoom;
    return withCam ? { x: sx - this.cam.x + this.w / 2, y: sy - this.cam.y + this.h * 0.58 } : { x: sx, y: sy };
  }
  private zoom() {
    return clamp(Math.min(this.w, this.h) / 620, 0.55, 1.5) * this.zoomUser;
  }

  private sprite(glyph: string, color: string, tint: boolean, material: string): HTMLCanvasElement {
    const key = `${glyph}|${tint ? color : ""}|${material}`;
    const hit = this.spriteCache.get(key);
    if (hit) return hit;
    const c = document.createElement("canvas");
    c.width = 112;
    c.height = 112;
    const x = c.getContext("2d")!;
    x.font = '88px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(glyph, 56, 62);
    if (tint || material) {
      x.globalCompositeOperation = "source-atop";
      const mc = material === "gold" ? "#FFC83D" : color;
      x.globalAlpha = material ? 0.62 : 0.5;
      if (color === "rainbow") {
        const gr = x.createLinearGradient(0, 0, 112, 112);
        ["#FF5869", "#FFD43B", "#36CF83", "#38A8FF", "#9565F5"].forEach((cc, i) => gr.addColorStop(i / 4, cc));
        x.fillStyle = gr;
      } else x.fillStyle = mc;
      x.fillRect(0, 0, 112, 112);
      if (material === "gold" || material === "metal" || material === "glass" || material === "ice") {
        x.globalAlpha = 0.35;
        const gr = x.createLinearGradient(0, 0, 112, 112);
        gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "rgba(255,255,255,0)"); gr.addColorStop(1, "#ffffff");
        x.fillStyle = gr;
        x.fillRect(0, 0, 112, 112);
      }
    }
    if (this.spriteCache.size > 200) this.spriteCache.clear();
    this.spriteCache.set(key, c);
    return c;
  }

  private poly(pts: [number, number][], fill: string, stroke?: string) {
    const c = this.ctx;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
  }

  /** isometric box centred on (x,y), base at z0 */
  private box(x: number, y: number, z0: number, w: number, d: number, h: number, color: string, lit = 0, windows?: { floors: number; cols: number; seed: number; night: number }) {
    const P = (px: number, py: number, pz: number): [number, number] => { const q = this.project(px, py, pz); return [q.x, q.y]; };
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - d / 2, y1 = y + d / 2, z1 = z0 + h;
    this.poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], lighten(color, 0.22 + lit * 0.1), "rgba(0,0,0,0.12)");
    this.poly([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], color, "rgba(0,0,0,0.12)");
    this.poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], darken(color, 0.22), "rgba(0,0,0,0.12)");
    if (windows) {
      const rng = mulberry32(windows.seed);
      for (let f = 0; f < windows.floors; f++) {
        for (let cI = 0; cI < windows.cols; cI++) {
          const u0 = (cI + 0.2) / windows.cols, u1 = (cI + 0.75) / windows.cols;
          const v0 = (f + 0.25) / windows.floors, v1 = (f + 0.72) / windows.floors;
          const onA = rng() < 0.35 + windows.night * 0.45;
          const wc = onA && windows.night > 0.2 ? "#FFE9A8" : "#BFE3FF";
          // right face (x = x1)
          this.poly([P(x1, y0 + u0 * d, z0 + v0 * h), P(x1, y0 + u1 * d, z0 + v0 * h), P(x1, y0 + u1 * d, z0 + v1 * h), P(x1, y0 + u0 * d, z0 + v1 * h)], wc);
          const onB = rng() < 0.35 + windows.night * 0.45;
          this.poly([P(x0 + u0 * w, y1, z0 + v0 * h), P(x0 + u1 * w, y1, z0 + v0 * h), P(x0 + u1 * w, y1, z0 + v1 * h), P(x0 + u0 * w, y1, z0 + v1 * h)], onB && windows.night > 0.2 ? "#FFE9A8" : darken("#BFE3FF", 0.25));
        }
      }
    }
  }

  private pyramid(x: number, y: number, z0: number, w: number, d: number, h: number, color: string) {
    const P = (px: number, py: number, pz: number): [number, number] => { const q = this.project(px, py, pz); return [q.x, q.y]; };
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - d / 2, y1 = y + d / 2;
    const apex = P(x, y, z0 + h);
    this.poly([P(x1, y0, z0), P(x1, y1, z0), apex], color, "rgba(0,0,0,0.15)");
    this.poly([P(x0, y1, z0), P(x1, y1, z0), apex], darken(color, 0.25), "rgba(0,0,0,0.15)");
  }

  private entityColor(e: WorldEntity, t: number): string {
    return e.color === "rainbow" ? rainbowAt(t * 0.15 + (e.seed % 100) / 100) : e.color;
  }

  private drawStructure(e: WorldEntity, s: Sim, night: number) {
    const c = this.ctx;
    const sc = e.scale;
    const col = this.entityColor(e, this.time);
    const entry = CATALOG[e.kind];
    const shape = entry?.shape ?? "block";
    const z = s.z;
    const floors = e.floors ?? entry?.floors ?? 3;
    const zoom = this.zoom();
    const pos = this.project(s.x, s.y, z);
    // shadow
    const sh = this.project(s.x, s.y, 0);
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.beginPath();
    c.ellipse(sh.x, sh.y, 3.2 * sc * TW * zoom, 1.6 * sc * TH * zoom * 1.4, 0, 0, Math.PI * 2);
    c.fill();
    if (e.floating && shape !== "planet" && shape !== "island") this.floatRock(s.x, s.y, z, 3 * sc);
    const wl = { night, seed: e.seed };
    switch (shape) {
      case "house": {
        const h = floors * 1.3 * sc;
        this.box(s.x, s.y, z, 3.6 * sc, 3.6 * sc, h, col, 0, { floors, cols: 2, ...wl });
        this.pyramid(s.x, s.y, z + h, 4.2 * sc, 4.2 * sc, 1.8 * sc, darken("#C94F3D", e.material ? 0 : 0));
        this.box(s.x + 1 * sc, s.y - 1 * sc, z + h + 0.6 * sc, 0.5 * sc, 0.5 * sc, 1.2 * sc, "#8E7F72");
        break;
      }
      case "tower": {
        const h = floors * 1.1 * sc;
        this.box(s.x, s.y, z, 2 * sc, 2 * sc, h, col, 0, { floors, cols: 1, ...wl });
        this.pyramid(s.x, s.y, z + h, 2.6 * sc, 2.6 * sc, 2 * sc, "#E5484D");
        break;
      }
      case "castle": {
        const h = floors * 1.4 * sc;
        const n = e.towers ?? 4;
        const spots: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]];
        const tower = (dx: number, dy: number) => {
          const th = h + 2.6 * sc;
          this.box(s.x + dx * 3.2 * sc, s.y + dy * 3.2 * sc, z, 1.6 * sc, 1.6 * sc, th, lighten(col, 0.08), 0, { floors: 3, cols: 1, ...wl });
          this.pyramid(s.x + dx * 3.2 * sc, s.y + dy * 3.2 * sc, z + th, 2.1 * sc, 2.1 * sc, 2.2 * sc, "#9565F5");
        };
        const back = spots.slice(0, n).filter((q) => q[0] + q[1] <= 0);
        const front = spots.slice(0, n).filter((q) => q[0] + q[1] > 0);
        back.forEach(([dx, dy]) => tower(dx, dy));
        this.box(s.x, s.y, z, 4.8 * sc, 4.8 * sc, h, col, 0, { floors, cols: 3, ...wl });
        this.box(s.x, s.y, z + h, 3 * sc, 3 * sc, 1.2 * sc, lighten(col, 0.1));
        this.pyramid(s.x, s.y, z + h + 1.2 * sc, 3.4 * sc, 3.4 * sc, 2.4 * sc, "#FF5869");
        front.forEach(([dx, dy]) => tower(dx, dy));
        break;
      }
      case "bridge": {
        this.box(s.x, s.y, z + 0.3 * sc, 9 * sc, 2.4 * sc, 0.5 * sc, col);
        for (let i = -4; i <= 4; i += 2) this.box(s.x + i * sc, s.y + 1.1 * sc, z + 0.8 * sc, 0.25 * sc, 0.25 * sc, 1.1 * sc, darken(col, 0.2));
        this.box(s.x - 4 * sc, s.y, z, 0.8 * sc, 2.2 * sc, 0.6 * sc, darken(col, 0.3));
        this.box(s.x + 4 * sc, s.y, z, 0.8 * sc, 2.2 * sc, 0.6 * sc, darken(col, 0.3));
        break;
      }
      case "planet": {
        const r = 2.6 * sc * TW * zoom;
        const g = c.createRadialGradient(pos.x - r * 0.35, pos.y - r * 0.4, r * 0.1, pos.x, pos.y, r);
        g.addColorStop(0, lighten(col, 0.5)); g.addColorStop(0.65, col); g.addColorStop(1, darken(col, 0.45));
        if (e.rings) { c.strokeStyle = "rgba(245,247,252,0.75)"; c.lineWidth = 5 * zoom; c.beginPath(); c.ellipse(pos.x, pos.y, r * 1.7, r * 0.45, -0.3, Math.PI, Math.PI * 2); c.stroke(); }
        c.fillStyle = g; c.beginPath(); c.arc(pos.x, pos.y, r, 0, Math.PI * 2); c.fill();
        c.fillStyle = "rgba(255,255,255,0.14)"; c.beginPath(); c.ellipse(pos.x + r * 0.15, pos.y + r * 0.2, r * 0.55, r * 0.14, 0.3, 0, Math.PI * 2); c.fill();
        if (e.rings) { c.strokeStyle = "rgba(245,247,252,0.9)"; c.lineWidth = 5 * zoom; c.beginPath(); c.ellipse(pos.x, pos.y, r * 1.7, r * 0.45, -0.3, 0, Math.PI); c.stroke(); }
        break;
      }
      case "island": {
        this.floatRock(s.x, s.y, z, 4 * sc);
        c.fillStyle = "#4FB06D"; c.beginPath(); c.ellipse(pos.x, pos.y, 4 * sc * TW * zoom * 0.8, 4 * sc * TH * zoom * 0.8, 0, 0, Math.PI * 2); c.fill();
        this.tree(s.x, s.y, z, 0.9 * sc);
        break;
      }
      case "pyramid": this.pyramid(s.x, s.y, z, 5 * sc, 5 * sc, 4.5 * sc, col); break;
      case "windmill": {
        const h = floors * 1.1 * sc;
        this.box(s.x, s.y, z, 2.2 * sc, 2.2 * sc, h, col);
        this.pyramid(s.x, s.y, z + h, 2.8 * sc, 2.8 * sc, 1.4 * sc, "#C94F3D");
        const hub = this.project(s.x + 1.2 * sc, s.y + 1.2 * sc, z + h * 0.8);
        c.strokeStyle = "#F5F7FC"; c.lineWidth = 5 * zoom * sc;
        for (let i = 0; i < 4; i++) { const a = s.t * 1.5 + (i * Math.PI) / 2; c.beginPath(); c.moveTo(hub.x, hub.y); c.lineTo(hub.x + Math.cos(a) * 2.6 * sc * TW * zoom, hub.y + Math.sin(a) * 2.6 * sc * TW * zoom); c.stroke(); }
        break;
      }
      case "fountain": {
        c.fillStyle = "#9AA7B8"; c.beginPath(); c.ellipse(pos.x, pos.y, 2.6 * sc * TW * zoom * 0.8, 2.6 * sc * TH * zoom * 0.8, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#7ADCF5"; c.beginPath(); c.ellipse(pos.x, pos.y - 2, 2.2 * sc * TW * zoom * 0.8, 2.2 * sc * TH * zoom * 0.8, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "rgba(220,245,255,0.9)"; c.lineWidth = 2;
        for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + s.t * 2; c.beginPath(); c.moveTo(pos.x, pos.y - 4); c.quadraticCurveTo(pos.x + Math.cos(a) * 14 * sc * zoom, pos.y - 34 * sc * zoom, pos.x + Math.cos(a) * 24 * sc * zoom, pos.y + 4); c.stroke(); }
        break;
      }
      case "stadium": {
        c.fillStyle = "#6E7A8C"; c.beginPath(); c.ellipse(pos.x, pos.y, 7 * sc * TW * zoom * 0.8, 7 * sc * TH * zoom * 0.8, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#4FB06D"; c.beginPath(); c.ellipse(pos.x, pos.y, 5 * sc * TW * zoom * 0.8, 5 * sc * TH * zoom * 0.8, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "#F5F7FC"; c.lineWidth = 2; c.beginPath(); c.ellipse(pos.x, pos.y, 3 * sc * TW * zoom * 0.6, 3 * sc * TH * zoom * 0.6, 0, 0, Math.PI * 2); c.stroke();
        break;
      }
      case "park": {
        c.fillStyle = "#58B96B"; c.beginPath(); c.ellipse(pos.x, pos.y, 7 * sc * TW * zoom * 0.7, 7 * sc * TH * zoom * 0.7, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#7ADCF5"; c.beginPath(); c.ellipse(pos.x + 8 * zoom, pos.y + 4 * zoom, 28 * zoom, 12 * zoom, 0, 0, Math.PI * 2); c.fill();
        [[-3, -2], [3, -3], [-2, 3], [4, 2]].forEach(([dx, dy]) => this.tree(s.x + dx * sc, s.y + dy * sc, z, 0.8));
        break;
      }
      case "platform": {
        this.box(s.x, s.y, z - 0.5, 4.4 * sc, 4.4 * sc, 0.5, col);
        break;
      }
      case "spinner": {
        const a = s.rot;
        const p1 = this.project(s.x + Math.cos(a) * 2.6, s.y + Math.sin(a) * 2.6, z + 0.5);
        const p2 = this.project(s.x - Math.cos(a) * 2.6, s.y - Math.sin(a) * 2.6, z + 0.5);
        c.strokeStyle = "#FF5869"; c.lineWidth = 7 * zoom; c.lineCap = "round";
        c.beginPath(); c.moveTo(p1.x, p1.y); c.lineTo(p2.x, p2.y); c.stroke();
        c.strokeStyle = "#F5F7FC"; c.lineWidth = 2 * zoom; c.beginPath(); c.moveTo(p1.x, p1.y); c.lineTo(p2.x, p2.y); c.stroke();
        this.box(s.x, s.y, z, 0.7, 0.7, 0.9, "#3B4A66");
        break;
      }
      default: {
        const h = floors * 1.05 * sc;
        const bw = (e.kind === "skyscraper" ? 2.9 : 3.4) * sc;
        this.box(s.x, s.y, z, bw, bw, h, col, 0, { floors: Math.min(floors, 24), cols: 3, ...wl });
        this.box(s.x, s.y, z + h, bw * 0.6, bw * 0.6, 0.5 * sc, darken(col, 0.15));
        if (floors > 14) this.box(s.x, s.y, z + h + 0.5 * sc, 0.2, 0.2, 2.2 * sc, "#CBD3E1");
      }
    }
    if (e.components.includes("glow")) {
      c.fillStyle = "rgba(255,233,168,0.18)";
      c.beginPath(); c.arc(pos.x, pos.y - 20 * zoom, 52 * sc * zoom, 0, Math.PI * 2); c.fill();
    }
  }

  private floatRock(x: number, y: number, z: number, r: number) {
    const c = this.ctx;
    const zoom = this.zoom();
    const a = this.project(x, y, z);
    const rw = r * TW * zoom * 0.85;
    const rh = r * TH * zoom * 0.85;
    c.fillStyle = "#7A5C46";
    c.beginPath();
    c.moveTo(a.x - rw, a.y);
    c.lineTo(a.x - rw * 0.2, a.y + r * 10 * zoom);
    c.lineTo(a.x + rw * 0.25, a.y + r * 6 * zoom);
    c.lineTo(a.x + rw, a.y);
    c.ellipse(a.x, a.y, rw, rh, 0, 0, Math.PI, true);
    c.fill();
    c.fillStyle = "#5FBE6E";
    c.beginPath(); c.ellipse(a.x, a.y, rw, rh, 0, 0, Math.PI * 2); c.fill();
  }

  private tree(x: number, y: number, z: number, s: number, pine = false, palm = false) {
    const c = this.ctx;
    const zoom = this.zoom();
    const b = this.project(x, y, z);
    const k = s * zoom;
    c.fillStyle = "rgba(0,0,0,0.15)"; c.beginPath(); c.ellipse(b.x, b.y, 12 * k, 5 * k, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#8A5A3C"; c.fillRect(b.x - 3 * k, b.y - 22 * k, 6 * k, 22 * k);
    if (palm) {
      c.strokeStyle = "#36CF83"; c.lineWidth = 5 * k; c.lineCap = "round";
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c.beginPath(); c.moveTo(b.x, b.y - 22 * k); c.quadraticCurveTo(b.x + Math.cos(a) * 14 * k, b.y - 36 * k, b.x + Math.cos(a) * 24 * k, b.y - 18 * k + Math.sin(a) * 4 * k); c.stroke(); }
    } else if (pine) {
      for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? "#2F9E5F" : "#36B56B"; c.beginPath(); c.moveTo(b.x, b.y - (46 - i * 4) * k - 4 * k); c.lineTo(b.x + (16 - i * 2) * k * (1 + i * 0.25), b.y - (14 + i * 10) * k); c.lineTo(b.x - (16 - i * 2) * k * (1 + i * 0.25), b.y - (14 + i * 10) * k); c.fill(); }
    } else {
      c.fillStyle = "#3FAE5A"; c.beginPath(); c.arc(b.x, b.y - 32 * k, 16 * k, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#58C873"; c.beginPath(); c.arc(b.x - 5 * k, b.y - 36 * k, 9 * k, 0, Math.PI * 2); c.fill();
    }
  }

  private drawDecor(d: Decor, night: number) {
    const c = this.ctx;
    const zoom = this.zoom();
    const b = this.project(d.x, d.y, 0);
    const k = d.s * zoom;
    switch (d.kind) {
      case "tree": this.tree(d.x, d.y, 0, d.s); break;
      case "pine": this.tree(d.x, d.y, 0, d.s, true); break;
      case "palm": this.tree(d.x, d.y, 0, d.s, false, true); break;
      case "rock": c.fillStyle = "#8E97A6"; c.beginPath(); c.ellipse(b.x, b.y - 6 * k, 14 * k, 9 * k, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = "#A8B1C0"; c.beginPath(); c.ellipse(b.x - 3 * k, b.y - 9 * k, 8 * k, 5 * k, 0, 0, Math.PI * 2); c.fill(); break;
      case "lamp":
        c.fillStyle = "#3B4A66"; c.fillRect(b.x - 1.5 * k, b.y - 30 * k, 3 * k, 30 * k);
        c.fillStyle = night > 0.3 ? "#FFE9A8" : "#E8EEF9"; c.beginPath(); c.arc(b.x, b.y - 32 * k, 4 * k, 0, Math.PI * 2); c.fill();
        if (night > 0.3) { c.fillStyle = "rgba(255,233,168,0.18)"; c.beginPath(); c.arc(b.x, b.y - 30 * k, 22 * k, 0, Math.PI * 2); c.fill(); }
        break;
      case "bench": c.fillStyle = "#8A5A3C"; c.fillRect(b.x - 9 * k, b.y - 8 * k, 18 * k, 4 * k); c.fillRect(b.x - 9 * k, b.y - 14 * k, 18 * k, 3 * k); break;
      case "bgbuilding": {
        const h = 6 + (d.seed % 14);
        this.box(d.x, d.y, 0, 3.4, 3.4, h * d.s * 0.7, ["#5E7CA3", "#8FA3BF", "#6C89B0"][d.seed % 3], 0, { floors: Math.min(h, 12), cols: 3, seed: d.seed, night });
        break;
      }
      case "shell": c.fillStyle = "#FFB6C8"; c.beginPath(); c.arc(b.x, b.y - 3 * k, 5 * k, Math.PI, 0); c.fill(); break;
      case "wall": this.box(d.x, d.y, 0, 4, 1.2, 3, "#A9A3B8"); break;
      case "mushroom": c.fillStyle = "#F5F7FC"; c.fillRect(b.x - 2 * k, b.y - 9 * k, 4 * k, 9 * k); c.fillStyle = "#FF5869"; c.beginPath(); c.ellipse(b.x, b.y - 10 * k, 10 * k, 7 * k, 0, Math.PI, 0); c.fill(); break;
      case "crater": c.fillStyle = "rgba(20,24,50,0.35)"; c.beginPath(); c.ellipse(b.x, b.y, 22 * k, 11 * k, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = "rgba(255,255,255,0.15)"; c.stroke(); break;
      case "antenna": c.strokeStyle = "#CBD3E1"; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x, b.y - 38 * k); c.stroke(); c.fillStyle = "#FF5869"; c.beginPath(); c.arc(b.x, b.y - 40 * k, 3 * k, 0, Math.PI * 2); c.fill(); break;
      default: break;
    }
  }

  private drawCreature(e: WorldEntity, s: Sim) {
    const c = this.ctx;
    const zoom = this.zoom();
    const entry = CATALOG[e.kind] ?? CATALOG.mystery;
    const px = this.project(s.x, s.y, s.z);
    const gp = this.project(s.x, s.y, 0);
    const size = 40 * e.scale * zoom;
    const clampSize = Math.min(size, 900);
    c.fillStyle = "rgba(0,0,0,0.2)";
    c.beginPath(); c.ellipse(gp.x, gp.y, clampSize * 0.35, clampSize * 0.13, 0, 0, Math.PI * 2); c.fill();
    c.save();
    c.translate(px.x, px.y - clampSize * 0.45);
    if (s.rot) c.rotate(s.rot);
    const flap = Math.sin(this.time * (this.settings.reduceMotion ? 0 : 9)) * 0.35;
    if (e.components.includes("wings")) this.wings(clampSize, flap, "#F5F7FC", false);
    if (e.components.includes("jetpack")) { c.fillStyle = "#3B4A66"; c.fillRect(-clampSize * 0.42, -clampSize * 0.1, clampSize * 0.14, clampSize * 0.3); if (!this.settings.reduceFlashes) { c.fillStyle = "#FF8A4C"; c.beginPath(); c.moveTo(-clampSize * 0.42, clampSize * 0.2); c.lineTo(-clampSize * 0.28, clampSize * 0.2); c.lineTo(-clampSize * 0.35, clampSize * (0.38 + Math.random() * 0.1)); c.fill(); } }
    if (e.components.includes("tail")) { c.strokeStyle = e.color === "rainbow" ? "#FF8FC7" : darken(e.color, 0.15); c.lineWidth = clampSize * 0.09; c.lineCap = "round"; c.beginPath(); c.moveTo(-clampSize * 0.3, clampSize * 0.15); c.quadraticCurveTo(-clampSize * 0.7, clampSize * 0.3, -clampSize * 0.6, -clampSize * 0.1); c.stroke(); }
    if (e.kind === "mystery") this.blob(e, clampSize);
    else {
      const tinted = e.material !== "" || (e.color !== entry.color && e.color !== "");
      const spr = this.sprite(entry.glyph, e.color, tinted, e.material);
      c.drawImage(spr, -clampSize / 2, -clampSize / 2, clampSize, clampSize);
    }
    if (e.components.includes("horns")) { c.fillStyle = "#F5F7FC"; for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * clampSize * 0.12, -clampSize * 0.42); c.lineTo(sx * clampSize * 0.26, -clampSize * 0.62); c.lineTo(sx * clampSize * 0.28, -clampSize * 0.36); c.fill(); } }
    if (e.components.includes("crown")) { c.font = `${clampSize * 0.35}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"`; c.textAlign = "center"; c.fillText("👑", 0, -clampSize * 0.48); }
    if (e.components.includes("hat")) { c.font = `${clampSize * 0.35}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"`; c.textAlign = "center"; c.fillText("🎩", 0, -clampSize * 0.5); }
    if (e.components.includes("rings")) { c.strokeStyle = "#FFD43B"; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, clampSize * 0.7, clampSize * 0.18, -0.2, 0, Math.PI * 2); c.stroke(); }
    if (e.components.includes("wheels")) { c.fillStyle = "#232B3B"; for (const sx of [-1, 1]) { c.beginPath(); c.arc(sx * clampSize * 0.25, clampSize * 0.32, clampSize * 0.1, 0, Math.PI * 2); c.fill(); } }
    if (e.components.includes("vendor")) { c.font = `${clampSize * 0.3}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"`; c.textAlign = "center"; c.fillText(CATALOG[e.wares ?? ""]?.glyph ?? "🛍️", clampSize * 0.4, -clampSize * 0.4); }
    if (e.components.includes("glow")) { c.fillStyle = "rgba(255,233,168,0.22)"; c.beginPath(); c.arc(0, 0, clampSize * 0.7, 0, Math.PI * 2); c.fill(); }
    c.restore();
  }

  private wings(size: number, flap: number, color: string, flying: boolean) {
    const c = this.ctx;
    for (const sx of [-1, 1]) {
      c.save();
      c.rotate(sx * (0.5 + flap));
      c.fillStyle = color;
      c.globalAlpha = 0.92;
      c.beginPath();
      c.ellipse(sx * size * 0.55, -size * 0.12, size * 0.4, size * (flying ? 0.14 : 0.18), 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(100,120,160,0.4)";
      c.stroke();
      c.restore();
    }
    c.globalAlpha = 1;
  }

  private blob(e: WorldEntity, size: number) {
    const c = this.ctx;
    const rng = mulberry32(e.seed);
    const col = e.color === "rainbow" ? rainbowAt(this.time * 0.2) : e.color;
    const w = size * 0.42;
    c.fillStyle = col;
    c.beginPath(); c.ellipse(0, size * 0.05, w, w * (0.85 + rng() * 0.3), 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "rgba(255,255,255,0.28)"; c.beginPath(); c.ellipse(-w * 0.3, -w * 0.25, w * 0.35, w * 0.2, -0.5, 0, Math.PI * 2); c.fill();
    const spikes = Math.floor(rng() * 4);
    c.fillStyle = darken(col, 0.2);
    for (let i = 0; i < spikes; i++) { const a = -Math.PI / 2 + (i - (spikes - 1) / 2) * 0.55; c.beginPath(); c.moveTo(Math.cos(a - 0.15) * w, Math.sin(a - 0.15) * w); c.lineTo(Math.cos(a) * w * 1.35, Math.sin(a) * w * 1.35); c.lineTo(Math.cos(a + 0.15) * w, Math.sin(a + 0.15) * w); c.fill(); }
    if (rng() > 0.5) { c.strokeStyle = darken(col, 0.3); c.lineWidth = 2; c.beginPath(); c.moveTo(0, -w); c.lineTo(w * 0.2, -w * 1.5); c.stroke(); c.fillStyle = "#FFD43B"; c.beginPath(); c.arc(w * 0.2, -w * 1.5, 3, 0, Math.PI * 2); c.fill(); }
    const eyes = rng() > 0.7 ? 1 : 2;
    c.fillStyle = "#fff";
    for (let i = 0; i < eyes; i++) { const ex = (eyes === 1 ? 0 : (i - 0.5) * w * 0.7); c.beginPath(); c.arc(ex, -w * 0.1, w * 0.2, 0, Math.PI * 2); c.fill(); c.fillStyle = "#232B3B"; c.beginPath(); c.arc(ex + 1, -w * 0.08, w * 0.09, 0, Math.PI * 2); c.fill(); c.fillStyle = "#fff"; }
    c.strokeStyle = "#232B3B"; c.lineWidth = 2; c.beginPath(); c.arc(0, w * 0.2, w * 0.18, 0.2, Math.PI - 0.2); c.stroke();
  }

  private avatar(x: number, y: number, z: number, name: string, id: string, isMe: boolean) {
    const c = this.ctx;
    const zoom = this.zoom();
    const p = this.project(x, y, z);
    const g = this.project(x, y, 0);
    const state = isMe ? this.me() : this.world?.players[id];
    const scale = state?.scale ?? 1;
    const k = zoom * scale;
    const hue = [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
    const invisible = (state?.abilities ?? []).some((a) => a.name === "invisibility" && (a.until === null || a.until > Date.now()));
    c.save();
    c.globalAlpha = invisible ? (isMe ? 0.35 : 0.12) : 1;
    c.fillStyle = "rgba(0,0,0,0.22)"; c.beginPath(); c.ellipse(g.x, g.y, 14 * k, 6 * k, 0, 0, Math.PI * 2); c.fill();
    c.translate(p.x, p.y);
    const moving = isMe ? Math.hypot(this.player.vx, this.player.vy) > 0.05 && this.player.onGround : false;
    const swing = moving ? Math.sin(this.time * 12) * 5 * k : 0;
    if (state?.form) {
      const entry = CATALOG[state.form];
      const size = 54 * k * (entry?.scale ?? 1) * 0.8;
      c.translate(0, -size * 0.45);
      if (state.components.includes("wings")) this.wings(size, Math.sin(this.time * 9) * 0.3, "#F5F7FC", false);
      c.drawImage(this.sprite(entry?.glyph ?? "✨", state.color || entry?.color || "#fff", !!state.color, state.material), -size / 2, -size / 2, size, size);
      c.translate(0, size * 0.45);
    } else {
      const skin = "#FFD9A8";
      const shirt = `hsl(${hue},70%,55%)`;
      const pants = `hsl(${(hue + 200) % 360},45%,30%)`;
      const body = state?.color ? state.color : shirt;
      if (state?.components.includes("wings")) { c.save(); c.translate(0, -18 * k); this.wings(30 * k, Math.sin(this.time * 9) * 0.3, "#F5F7FC", false); c.restore(); }
      c.fillStyle = pants; c.fillRect(-7 * k, -12 * k + swing * 0.2, 6 * k, 12 * k - swing * 0.3); c.fillRect(1 * k, -12 * k - swing * 0.2, 6 * k, 12 * k + swing * 0.3);
      c.fillStyle = body; c.fillRect(-9 * k, -28 * k, 18 * k, 17 * k);
      c.fillStyle = skin; c.fillRect(-13 * k, -28 * k + swing * 0.5, 4 * k, 14 * k); c.fillRect(9 * k, -28 * k - swing * 0.5, 4 * k, 14 * k);
      c.fillRect(-7 * k, -42 * k, 14 * k, 14 * k);
      c.fillStyle = "#232B3B"; c.fillRect(-4 * k, -37 * k, 2 * k, 3 * k); c.fillRect(2 * k, -37 * k, 2 * k, 3 * k);
      c.fillRect(-3 * k, -32 * k, 6 * k, 1.4 * k);
      if (state?.components.includes("crown")) { c.font = `${16 * k}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"`; c.textAlign = "center"; c.fillText("👑", 0, -42 * k); }
      if (state?.components.includes("horns")) { c.fillStyle = "#F5F7FC"; for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 3 * k, -42 * k); c.lineTo(sx * 7 * k, -52 * k); c.lineTo(sx * 8 * k, -42 * k); c.fill(); } }
    }
    const shield = (state?.abilities ?? []).some((a) => a.name === "shield" && (a.until === null || a.until > Date.now()));
    if (shield) { c.strokeStyle = "rgba(56,168,255,0.8)"; c.fillStyle = "rgba(56,168,255,0.12)"; c.lineWidth = 2; c.beginPath(); c.arc(0, -22 * k, 32 * k, 0, Math.PI * 2); c.fill(); c.stroke(); }
    c.globalAlpha = 1;
    c.font = `600 ${Math.max(10, 11 * zoom)}px system-ui, sans-serif`;
    c.textAlign = "center";
    const label = name.slice(0, 16);
    const wdt = c.measureText(label).width + 12;
    c.fillStyle = isMe ? "rgba(255,212,59,0.95)" : "rgba(20,32,54,0.78)";
    const ty = -58 * k - (state?.form ? 14 * k : 0);
    c.beginPath(); c.roundRect(-wdt / 2, ty - 11, wdt, 16, 8); c.fill();
    c.fillStyle = isMe ? "#142036" : "#F5F7FC";
    c.fillText(label, 0, ty + 1);
    c.restore();
  }

  private drawDisaster(d: WorldState["disasters"][number]) {
    const c = this.ctx;
    const zoom = this.zoom();
    const age = (Date.now() - d.startedAt) / 1000;
    const total = (d.endsAt - d.startedAt) / 1000;
    const fade = Math.min(1, age / 2, (total - age) / 2);
    if (fade <= 0) return;
    const b = this.project(d.x, d.y, 0);
    c.save();
    c.globalAlpha = Math.max(0, fade);
    switch (d.kind) {
      case "tornado": {
        for (let i = 0; i < 16; i++) {
          const t = i / 16;
          const y = b.y - t * 190 * zoom * d.intensity;
          const w = (14 + t * 70) * zoom;
          const wob = Math.sin(this.time * 4 + t * 8) * 10 * zoom;
          c.strokeStyle = `rgba(${130 + i * 4},${140 + i * 4},${160 + i * 3},0.65)`;
          c.lineWidth = 5 * zoom;
          c.beginPath(); c.ellipse(b.x + wob, y, w, w * 0.28, 0, 0, Math.PI * 2); c.stroke();
        }
        break;
      }
      case "tsunami": case "flood": {
        const prog = (age % 8) / 8;
        c.fillStyle = "rgba(56,168,255,0.35)";
        c.beginPath(); c.ellipse(b.x, b.y, (60 + prog * 520) * zoom, (30 + prog * 260) * zoom, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "rgba(245,247,252,0.7)"; c.lineWidth = 4 * zoom; c.stroke();
        break;
      }
      case "earthquake": {
        c.strokeStyle = "rgba(40,30,20,0.6)"; c.lineWidth = 3;
        for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(b.x - 80 * zoom, b.y + (i - 3) * 14 * zoom); for (let k = 1; k <= 8; k++) c.lineTo(b.x - 80 * zoom + k * 20 * zoom, b.y + (i - 3) * 14 * zoom + ((k * 37 + i * 11) % 11) - 5); c.stroke(); }
        break;
      }
      case "volcano": {
        const top = this.project(d.x, d.y, 6 * d.intensity + 2);
        c.fillStyle = "#6B4A3A"; c.beginPath(); c.moveTo(b.x - 70 * zoom, b.y); c.lineTo(top.x - 14 * zoom, top.y); c.lineTo(top.x + 14 * zoom, top.y); c.lineTo(b.x + 70 * zoom, b.y); c.fill();
        c.fillStyle = "#FF5A1F"; c.beginPath(); c.ellipse(top.x, top.y, 14 * zoom, 5 * zoom, 0, 0, Math.PI * 2); c.fill();
        if (Math.random() < 0.5 && this.particles.length < this.maxParticles()) this.particles.push({ x: d.x, y: d.y, z: 8 * d.intensity, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, vz: 10 + Math.random() * 8, life: 1.6, max: 1.6, color: "#FF8A4C", size: 5, g: 16 });
        break;
      }
      case "blackhole": {
        for (let i = 0; i < 5; i++) { c.strokeStyle = `rgba(149,101,245,${0.7 - i * 0.12})`; c.lineWidth = 4 * zoom; c.beginPath(); c.ellipse(b.x, b.y - 30 * zoom, (60 - i * 8) * zoom, (20 - i * 2.5) * zoom, this.time * (1 + i * 0.3), 0, Math.PI * 1.6); c.stroke(); }
        c.fillStyle = "#05060F"; c.beginPath(); c.arc(b.x, b.y - 30 * zoom, 22 * zoom, 0, Math.PI * 2); c.fill();
        break;
      }
      default: break;
    }
    c.restore();
  }

  private render() {
    const w = this.world;
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    if (!w) return;
    const day = this.daylight();
    const night = 1 - day;
    const meta = MAP_META[w.map];
    const zoom = this.zoom();
    // sky
    const sky = c.createLinearGradient(0, 0, 0, this.h);
    sky.addColorStop(0, mix(meta.sky[0], "#070B22", night * (w.map === "outer_space" ? 0 : 0.88)));
    sky.addColorStop(1, mix(meta.sky[1], w.time === "sunset" || w.time === "dawn" ? "#FF9E7A" : "#1B2550", w.time === "sunset" || w.time === "dawn" ? 0.55 : night * 0.8));
    c.fillStyle = sky;
    c.fillRect(0, 0, this.w, this.h);
    const gray = w.weather === "storm" ? 0.55 : w.weather === "rain" ? 0.3 : w.weather === "fog" ? 0.45 : 0;
    // stars
    if (night > 0.35 || w.map === "outer_space") {
      const rng = mulberry32(99);
      c.fillStyle = "#fff";
      for (let i = 0; i < (this.settings.quality === "low" ? 50 : 130); i++) {
        const sx = rng() * this.w, sy = rng() * this.h * 0.7;
        c.globalAlpha = (0.3 + rng() * 0.7) * Math.min(1, night * 1.6) * (this.settings.reduceFlashes ? 1 : 0.7 + 0.3 * Math.sin(this.time * 2 + i));
        c.fillRect(sx, sy, 1.6, 1.6);
      }
      c.globalAlpha = 1;
    }
    // sun / moon
    const arc = day > 0.35 ? 0.2 + (1 - day) * 0.5 : 0.25;
    c.fillStyle = day > 0.3 ? "rgba(255,240,170,0.95)" : "rgba(235,240,255,0.9)";
    if (w.map === "outer_space") { c.fillStyle = "#4DA3FF"; c.beginPath(); c.arc(this.w * 0.8, this.h * 0.2, 46 * zoom, 0, Math.PI * 2); c.fill(); c.fillStyle = "rgba(255,255,255,0.15)"; c.beginPath(); c.arc(this.w * 0.78, this.h * 0.18, 20 * zoom, 0, Math.PI * 2); c.fill(); }
    else { c.beginPath(); c.arc(this.w * (0.25 + arc), this.h * (0.12 + arc * 0.2), 30 * zoom, 0, Math.PI * 2); c.fill(); }
    // clouds
    if (w.map !== "outer_space") {
      c.fillStyle = `rgba(255,255,255,${0.75 - gray * 0.2 - night * 0.45})`;
      const drift = this.settings.reduceMotion ? 0 : this.time * 8;
      for (let i = 0; i < 6; i++) { const cx = ((i * 260 + drift) % (this.w + 300)) - 150; const cy = 40 + (i % 3) * 38; c.beginPath(); c.ellipse(cx, cy, 60 * zoom, 18 * zoom, 0, 0, Math.PI * 2); c.ellipse(cx + 30 * zoom, cy - 8, 40 * zoom, 16 * zoom, 0, 0, Math.PI * 2); c.fill(); }
    }
    // shake
    c.save();
    if (this.shake > 0.01 && this.settings.shake && !this.settings.reduceMotion) c.translate((Math.random() - 0.5) * 10 * this.shake, (Math.random() - 0.5) * 10 * this.shake);
    // outer ground & ground
    const P = (x: number, y: number): [number, number] => { const q = this.project(x, y, 0); return [q.x, q.y]; };
    const ext = R * 2.2;
    this.poly([P(-ext, -ext), P(ext, -ext), P(ext, ext), P(-ext, ext)], mix(OUTER[w.map], "#0b1030", night * 0.55));
    if (w.map === "paradise_island") {
      c.save(); c.globalAlpha = 0.25; c.strokeStyle = "#fff"; c.lineWidth = 2;
      for (let i = 0; i < 8; i++) { const o = R + 3 + i * 4 + Math.sin(this.time + i) * (this.settings.reduceMotion ? 0 : 1.2); c.beginPath(); const a = P(-o, o), b = P(o, o), d = P(o, -o); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.stroke(); }
      c.restore();
    }
    const gcol = w.ground.color;
    const gm = w.ground.material;
    this.poly([P(-R, -R), P(R, -R), P(R, R), P(-R, R)], mix(gcol, "#0b1030", night * 0.5), "rgba(0,0,0,0.25)");
    if (gm === "lava") {
      c.save();
      const pulse = this.settings.reduceFlashes ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 3);
      c.globalAlpha = 0.4 + pulse * 0.25;
      c.fillStyle = "#FFB020";
      const rng = mulberry32(5);
      for (let i = 0; i < 40; i++) { const q = this.project((rng() - 0.5) * R * 2, (rng() - 0.5) * R * 2, 0); c.beginPath(); c.ellipse(q.x, q.y, (10 + rng() * 40) * zoom, (4 + rng() * 14) * zoom, 0, 0, Math.PI * 2); c.fill(); }
      c.restore();
    } else if (gm === "water") {
      c.save(); c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = 1.5;
      const rng = mulberry32(8);
      for (let i = 0; i < 50; i++) { const q = this.project((rng() - 0.5) * R * 2, (rng() - 0.5) * R * 2, 0); const o = this.settings.reduceMotion ? 0 : Math.sin(this.time * 2 + i) * 4; c.beginPath(); c.ellipse(q.x + o, q.y, 18 * zoom, 5 * zoom, 0, 0, Math.PI); c.stroke(); }
      c.restore();
    } else if (gm === "ice" || gm === "glass" || gm === "gold") {
      c.save(); c.globalAlpha = 0.25; c.strokeStyle = "#fff"; c.lineWidth = 2;
      const rng = mulberry32(3);
      for (let i = 0; i < 22; i++) { const a = this.project((rng() - 0.5) * R * 2, (rng() - 0.5) * R * 2, 0); const b = this.project((rng() - 0.5) * R * 2, (rng() - 0.5) * R * 2, 0); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + (b.x - a.x) * 0.06, a.y + (b.y - a.y) * 0.06); c.stroke(); }
      c.restore();
    }
    // studs (classic Roblox grid)
    c.fillStyle = "rgba(255,255,255,0.13)";
    const step = 4;
    for (let gx = -R; gx <= R; gx += step) for (let gy = -R; gy <= R; gy += step) {
      if (Math.abs(gx - this.player.x) > 30 || Math.abs(gy - this.player.y) > 30) continue;
      const q = this.project(gx, gy, 0);
      c.beginPath(); c.ellipse(q.x, q.y, 2.4 * zoom, 1.2 * zoom, 0, 0, Math.PI * 2); c.fill();
    }
    if (w.map === "reality_city") {
      c.fillStyle = "rgba(60,70,90,0.55)";
      for (const rx of [-26, 0, 26]) this.poly([P(rx - 3, -R), P(rx + 3, -R), P(rx + 3, R), P(rx - 3, R)], "rgba(70,80,100,0.5)");
      this.poly([P(-R, -3), P(R, -3), P(R, 3), P(-R, 3)], "rgba(70,80,100,0.5)");
      c.strokeStyle = "rgba(255,255,255,0.5)"; c.setLineDash([8, 8]); c.lineWidth = 2; c.beginPath(); const a = P(-R, 0), b = P(R, 0); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.setLineDash([]);
    }
    // depth-sorted drawables
    const items: Drawable[] = [];
    const maxDecor = this.settings.quality === "low" ? 25 : this.settings.quality === "medium" ? 45 : 90;
    this.decor.slice(0, maxDecor).forEach((d) => items.push({ depth: d.x + d.y, draw: () => this.drawDecor(d, night) }));
    for (const e of w.entities) {
      const s = this.sims.get(e.id);
      if (!s) continue;
      const entry = CATALOG[e.kind];
      const isStruct = entry?.category === "structure" || e.kind === "spinner";
      items.push({ depth: s.x + s.y + (isStruct ? 0 : 0.01) + (e.kind === "platform" ? -0.2 : 0), draw: () => (isStruct ? this.drawStructure(e, s, night) : this.drawCreature(e, s)) });
      if (e.id === w.refs[this.myId]?.[0] || Math.hypot(s.x - this.player.x, s.y - this.player.y) < 9) {
        items.push({ depth: s.x + s.y + 50, draw: () => this.nameTag(e, s) });
      }
    }
    items.push({ depth: this.player.x + this.player.y + 0.02, draw: () => this.avatar(this.player.x, this.player.y, this.player.z, this.myName || "You", this.myId, true) });
    for (const o of this.others.values()) items.push({ depth: o.x + o.y, draw: () => this.avatar(o.x, o.y, o.z, o.name, o.id, false) });
    for (const d of w.disasters) items.push({ depth: d.x + d.y, draw: () => this.drawDisaster(d) });
    items.sort((a, b) => a.depth - b.depth);
    for (const it of items) it.draw();
    // particles
    for (const q of this.particles) {
      const p = this.project(q.x, q.y, q.z);
      c.globalAlpha = Math.max(0, Math.min(1, q.life / (q.max * 0.5)));
      if (q.glyph) { c.font = `${q.size * zoom}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"`; c.textAlign = "center"; c.fillText(q.glyph, p.x, p.y); }
      else { c.fillStyle = q.color ?? "#fff"; c.beginPath(); c.arc(p.x, p.y, q.size * zoom * 0.6, 0, Math.PI * 2); c.fill(); }
    }
    c.globalAlpha = 1;
    c.restore();
    // atmosphere overlays
    if (night > 0.1) { c.fillStyle = `rgba(10,16,48,${night * 0.38})`; c.fillRect(0, 0, this.w, this.h); }
    if (w.time === "sunset" || w.time === "dawn") { c.fillStyle = "rgba(255,140,90,0.14)"; c.fillRect(0, 0, this.w, this.h); }
    if (gray > 0) { c.fillStyle = `rgba(70,80,100,${gray * 0.45})`; c.fillRect(0, 0, this.w, this.h); }
    if (w.weather === "fog") { const fg = c.createLinearGradient(0, 0, 0, this.h); fg.addColorStop(0, "rgba(235,240,248,0.75)"); fg.addColorStop(1, "rgba(235,240,248,0.45)"); c.fillStyle = fg; c.fillRect(0, 0, this.w, this.h); }
    if (w.weather === "rainbow") {
      c.save(); c.globalAlpha = 0.5; c.lineWidth = 9 * zoom;
      ["#FF5869", "#FF8A4C", "#FFD43B", "#36CF83", "#38A8FF", "#9565F5"].forEach((col, i) => { c.strokeStyle = col; c.beginPath(); c.arc(this.w * 0.5, this.h * 0.95, this.h * 0.7 - i * 9 * zoom, Math.PI, 0); c.stroke(); });
      c.restore();
    }
    if (w.weather === "rain" || w.weather === "storm") {
      c.strokeStyle = "rgba(190,220,255,0.55)"; c.lineWidth = 1.2;
      for (const d of this.rain) {
        if (d.g) { c.font = `${22 * zoom}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"`; c.textAlign = "center"; c.fillText(d.g, d.x, d.y); }
        else { c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + 4, d.y + 14); c.stroke(); }
      }
      if (w.weather === "storm" && !this.settings.reduceFlashes && Math.sin(this.time * 1.3) > 0.985) { c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(0, 0, this.w, this.h); }
    }
    if (w.weather === "snow") { c.fillStyle = "rgba(255,255,255,0.9)"; for (const d of this.rain) { c.beginPath(); c.arc(d.x, d.y, 2.2, 0, Math.PI * 2); c.fill(); } }
    // vignette
    const vg = c.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.35, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(5,10,25,0.38)");
    c.fillStyle = vg; c.fillRect(0, 0, this.w, this.h);
  }

  private nameTag(e: WorldEntity, s: Sim) {
    const c = this.ctx;
    const zoom = this.zoom();
    const p = this.project(s.x, s.y, s.z + (CATALOG[e.kind]?.category === "structure" ? Math.min(30, (e.floors ?? 3) * 1.2 * e.scale + 4) : e.scale * 1.8 + 1));
    c.font = `600 ${Math.max(10, 11 * zoom)}px system-ui, sans-serif`;
    c.textAlign = "center";
    const t = e.label;
    const wd = c.measureText(t).width + 12;
    c.fillStyle = "rgba(20,32,54,0.72)";
    c.beginPath(); c.roundRect(p.x - wd / 2, p.y - 12, wd, 16, 8); c.fill();
    c.fillStyle = "#F5F7FC";
    c.fillText(t, p.x, p.y);
  }
}
