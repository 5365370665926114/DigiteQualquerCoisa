import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { profiles, worlds } from "@/db/schema";
import { levelFor, titleFor } from "@/reality/progression";
import { createWorld } from "@/reality/world";
import type { MapId, WorldState } from "@/reality/types";

/** Persistence with optimistic concurrency (version column) and idempotent creation. */
export async function loadWorld(id: string, map: MapId, hostId: string): Promise<{ state: WorldState; version: number }> {
  const rows = await db.select().from(worlds).where(eq(worlds.id, id)).limit(1);
  if (rows[0]) return { state: rows[0].state as WorldState, version: rows[0].version };
  await db.insert(worlds).values({ id, state: createWorld(map, hostId), version: 1 }).onConflictDoNothing();
  const again = await db.select().from(worlds).where(eq(worlds.id, id)).limit(1);
  return { state: again[0].state as WorldState, version: again[0].version };
}

export async function worldVersion(id: string): Promise<number | null> {
  const rows = await db.select({ v: worlds.version }).from(worlds).where(eq(worlds.id, id)).limit(1);
  return rows[0]?.v ?? null;
}

/**
 * Loads the world, lets `fn` compute a new state, then commits only if nobody else changed it meanwhile.
 * On conflict it retries (fn must be pure/re-runnable).
 */
export async function mutateWorld<T>(
  id: string,
  map: MapId,
  hostId: string,
  fn: (w: WorldState) => Promise<{ world: WorldState | null; out: T }>,
): Promise<{ out: T; version: number; world: WorldState }> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { state, version } = await loadWorld(id, map, hostId);
    const r = await fn(state);
    if (!r.world || r.world === state) return { out: r.out, version, world: state };
    const updated = await db
      .update(worlds)
      .set({ state: r.world, version: version + 1, updatedAt: new Date() })
      .where(and(eq(worlds.id, id), eq(worlds.version, version)))
      .returning({ v: worlds.version });
    if (updated.length) return { out: r.out, version: version + 1, world: r.world };
  }
  throw new Error("world_conflict");
}

export interface ProfileView {
  clientId?: string;
  name: string;
  xp: number;
  coins: number;
  commands: number;
  level: number;
  title: string;
  discoveries: string[];
}

function view(row: typeof profiles.$inferSelect): ProfileView {
  const level = levelFor(row.xp);
  return { name: row.name, xp: row.xp, coins: row.coins, commands: row.commands, level, title: titleFor(level), discoveries: (row.discoveries as string[]) ?? [] };
}

export async function getProfile(clientId: string, name: string): Promise<ProfileView> {
  await db.insert(profiles).values({ clientId, name }).onConflictDoNothing();
  const rows = await db.select().from(profiles).where(eq(profiles.clientId, clientId)).limit(1);
  return view(rows[0]);
}

export async function renameProfile(clientId: string, name: string): Promise<ProfileView> {
  await db.insert(profiles).values({ clientId, name }).onConflictDoUpdate({ target: profiles.clientId, set: { name, updatedAt: new Date() } });
  return getProfile(clientId, name);
}

export async function awardProfile(
  clientId: string,
  name: string,
  reward: { xp: number; coins: number; discoveries: string[]; command: boolean },
): Promise<{ profile: ProfileView; newDiscoveries: string[]; levelUp: boolean }> {
  const cur = await getProfile(clientId, name);
  const known = new Set(cur.discoveries);
  const fresh = reward.discoveries.filter((d) => !known.has(d));
  const merged = [...cur.discoveries, ...fresh].slice(-400);
  await db
    .update(profiles)
    .set({
      xp: sql`${profiles.xp} + ${reward.xp}`,
      coins: sql`${profiles.coins} + ${reward.coins}`,
      commands: sql`${profiles.commands} + ${reward.command ? 1 : 0}`,
      discoveries: merged,
      updatedAt: new Date(),
    })
    .where(eq(profiles.clientId, clientId));
  const after = await getProfile(clientId, name);
  return { profile: after, newDiscoveries: fresh, levelUp: after.level > cur.level };
}
