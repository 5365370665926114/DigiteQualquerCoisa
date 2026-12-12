import { index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/** One row per shared/solo world. `state` is the RealityOS WorldState; `version` is used for optimistic concurrency. */
export const worlds = pgTable("worlds", {
  id: text("id").primaryKey(),
  state: jsonb("state").notNull(),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Privacy-minimal telemetry: hashed client id, short text only for accepted requests. */
export const commandLogs = pgTable(
  "command_logs",
  {
    id: serial("id").primaryKey(),
    worldId: text("world_id").notNull(),
    clientHash: text("client_hash").notNull(),
    map: text("map").notNull(),
    text: text("text"),
    language: text("language").notNull(),
    tier: text("tier"),
    status: text("status").notNull(),
    intent: text("intent"),
    latencyMs: integer("latency_ms").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("command_logs_created_idx").on(t.createdAt)],
);

export const profiles = pgTable("profiles", {
  clientId: text("client_id").primaryKey(),
  name: text("name").notNull(),
  xp: integer("xp").notNull().default(0),
  coins: integer("coins").notNull().default(0),
  commands: integer("commands").notNull().default(0),
  discoveries: jsonb("discoveries").notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const galleryIdeas = pgTable(
  "gallery_ideas",
  {
    id: serial("id").primaryKey(),
    norm: text("norm").notNull(),
    text: text("text").notNull(),
    language: text("language").notNull(),
    authorName: text("author_name").notNull(),
    authorId: text("author_id").notNull(),
    likes: integer("likes").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("gallery_ideas_norm_uq").on(t.norm)],
);

export const ideaLikes = pgTable(
  "idea_likes",
  {
    ideaId: integer("idea_id").notNull(),
    clientId: text("client_id").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.ideaId, t.clientId] })],
);
