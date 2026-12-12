import { createHash } from "node:crypto";
import { checkText, sanitizeLabel } from "@/reality/safety";

/** Request guards: id validation, rate limiting, cooldowns, presence (in-memory, single instance). */
const g = globalThis as typeof globalThis & {
  __ta_buckets?: Map<string, { n: number; reset: number }>;
  __ta_cooldowns?: Map<string, number>;
  __ta_presence?: Map<string, Map<string, Presence>>;
};
const buckets = (g.__ta_buckets ??= new Map());
const cooldowns = (g.__ta_cooldowns ??= new Map());
const presence = (g.__ta_presence ??= new Map());

export interface Presence {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  at: number;
}

export const isClientId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(v);
export const isWorldId = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9-]{3,24}$/.test(v);

export function cleanName(raw: unknown, clientId: string): string {
  const fallback = `Player${clientId.slice(0, 4).toUpperCase()}`;
  if (typeof raw !== "string") return fallback;
  const label = sanitizeLabel(raw.slice(0, 16));
  if (!label || !checkText(label).ok) return fallback;
  return label.slice(0, 16);
}

export function hashId(id: string): string {
  return createHash("sha256").update("ta-v1:" + id).digest("hex").slice(0, 16);
}

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryMs: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset <= now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset <= now) buckets.delete(k);
    return { ok: true, retryMs: 0 };
  }
  b.n++;
  return b.n <= limit ? { ok: true, retryMs: 0 } : { ok: false, retryMs: b.reset - now };
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim().slice(0, 45);
}

export function cooldownRemaining(key: string): number {
  const until = cooldowns.get(key) ?? 0;
  return Math.max(0, until - Date.now());
}
export function setCooldown(key: string, ms: number) {
  cooldowns.set(key, Date.now() + ms);
  if (cooldowns.size > 5000) {
    const now = Date.now();
    for (const [k, v] of cooldowns) if (v <= now) cooldowns.delete(k);
  }
}

export const COOLDOWNS = {
  solo: { personal: 1000, global: 3000, studio: 3000 },
  shared: { personal: 2000, global: 10000, studio: 6000 },
} as const;

export function touchPresence(worldId: string, p: Presence) {
  let m = presence.get(worldId);
  if (!m) {
    m = new Map();
    presence.set(worldId, m);
  }
  m.set(p.id, p);
  const now = Date.now();
  for (const [k, v] of m) if (now - v.at > 20000) m.delete(k);
  if (presence.size > 500) for (const [k, v] of presence) if (v.size === 0) presence.delete(k);
}

export function activePlayers(worldId: string): Presence[] {
  const m = presence.get(worldId);
  if (!m) return [];
  const now = Date.now();
  return [...m.values()].filter((p) => now - p.at <= 20000);
}
