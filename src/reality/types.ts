/**
 * RealityOS shared types. Everything the AI / interpreter produces is expressed as a
 * versioned, schema-validated Plan made of whitelisted operations. No code is ever executed.
 */
export const ENGINE_VERSION = "1.0.0";
export const PLAN_VERSION = 1;

export type Scope = "personal" | "global" | "studio";
export type Lang = "pt" | "en" | "es";
export type Tier = "local" | "cache" | "ai";
export type MapId = "reality_city" | "paradise_island" | "magic_kingdom" | "outer_space" | "blank_reality";
export const MAP_IDS: readonly MapId[] = ["reality_city", "paradise_island", "magic_kingdom", "outer_space", "blank_reality"];

export const ACTIONS = [
  "spawn_entity",
  "build_structure",
  "modify_entity",
  "transform_entity",
  "attach_component",
  "grant_ability",
  "set_behavior",
  "set_weather",
  "trigger_disaster",
  "set_gravity",
  "set_time",
  "transform_ground",
  "create_rule",
  "remove_entity",
  "clear_world",
  "undo",
  "play_effect",
  "set_map",
  "build_course",
] as const;
export type ActionName = (typeof ACTIONS)[number];

export interface Operation {
  id: string;
  action: ActionName;
  /** "$opId" | "@last" | "@player" | "@everyone" | "@all" | "@all:<kind|structure>" | "@kind:<kind>" */
  target?: string;
  parameters: Record<string, unknown>;
}

export interface PlanMeta {
  unparsed: string[];
  approximations: string[];
}

export interface Plan {
  version: number;
  intent: string;
  scope: Scope;
  language: Lang;
  operations: Operation[];
  duration?: number;
  notes: string[];
  tier: Tier;
  confidence: number;
  meta?: PlanMeta;
}

export type Category = "creature" | "object" | "food" | "plant" | "vehicle" | "robot" | "structure" | "prop" | "npc" | "mystery";

export interface TimedAbility {
  name: string;
  until: number | null;
}

export interface WorldEntity {
  id: string;
  kind: string;
  category: Category;
  label: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  color: string;
  material: string;
  components: string[];
  abilities: TimedAbility[];
  behavior: string;
  owner: string;
  ownerName: string;
  createdAt: number;
  expiresAt: number;
  seed: number;
  floors?: number;
  towers?: number;
  floating?: boolean;
  rings?: boolean;
  anchor?: string;
  followId?: string;
  emits?: string;
  wares?: string;
  tags?: string[];
}

export interface PlayerState {
  id: string;
  name: string;
  form: string | null;
  formUntil: number | null;
  scale: number;
  color: string;
  material: string;
  components: string[];
  abilities: TimedAbility[];
  updatedAt: number;
}

export type RuleTrigger = { type: "jump" } | { type: "interval"; seconds: number } | { type: "weather"; weather: string } | { type: "disaster" };
export interface RuleAction {
  then: "spawn_entity" | "set_weather" | "play_effect" | "grant_ability";
  entity?: string;
  quantity?: number;
  weather?: string;
  effect?: string;
  ability?: string;
  everyone?: boolean;
}
export interface Rule {
  id: string;
  owner: string;
  ownerName: string;
  text: string;
  trigger: RuleTrigger;
  action: RuleAction;
  cooldownMs: number;
  lastFired: number;
  fired: number;
  maxFires: number;
  expiresAt: number;
}

export interface ActiveDisaster {
  id: string;
  kind: string;
  startedAt: number;
  endsAt: number;
  intensity: number;
  x: number;
  y: number;
}

export interface FxEvent {
  id: number;
  kind: string;
  at: number;
  by: string;
}

export interface EventLogItem {
  at: number;
  by: string;
  text: string;
  intent: string;
  status: string;
}

export interface CourseState {
  id: string;
  owner: string;
  startX: number;
  startY: number;
  startZ: number;
  trophyId: string;
  winner?: string;
  createdAt: number;
}

export type WorldCore = Omit<WorldState, "snapshots" | "events">;
export interface Snapshot {
  by: string;
  at: number;
  text: string;
  state: WorldCore;
}

export interface WorldState {
  v: number;
  seed: number;
  map: MapId;
  hostId: string;
  time: "auto" | "day" | "night" | "sunset" | "dawn";
  timeUntil: number | null;
  weather: string;
  weatherObject: string | null;
  weatherUntil: number | null;
  gravity: number;
  gravityUntil: number | null;
  ground: { material: string; color: string };
  entities: WorldEntity[];
  players: Record<string, PlayerState>;
  rules: Rule[];
  disasters: ActiveDisaster[];
  fx: FxEvent[];
  refs: Record<string, string[]>;
  counter: number;
  secrets: string[];
  course: CourseState | null;
  events: EventLogItem[];
  snapshots: Snapshot[];
}

export const LIMITS = {
  MAX_TEXT: 240,
  MAX_OPS: 14,
  MAX_ENTITIES: 150,
  MAX_QUANTITY: 30,
  MAX_RULES: 8,
  MAX_DISASTERS: 3,
  MAX_SNAPSHOTS: 5,
  WORLD_RADIUS: 44,
  MAX_SCALE: 40,
  MIN_SCALE: 0.1,
  ENTITY_TTL_MS: 20 * 60 * 1000,
  STRUCTURE_TTL_MS: 40 * 60 * 1000,
  MAX_COST: 900,
} as const;

export type PipelineStatus = "done" | "partial" | "failed" | "rejected" | "incompatible" | "cooldown" | "rate_limited" | "invalid";

export interface StageTrace {
  stage: "moderation" | "language" | "cache" | "interpret" | "validate" | "budget" | "execute" | "report";
  ms: number;
  note?: string;
}
