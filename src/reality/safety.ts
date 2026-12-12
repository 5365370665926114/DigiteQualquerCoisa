import { LIMITS } from "./types";
import { tokenize } from "./text";

/**
 * SafetyValidator: baseline moderation + prompt-injection screening.
 * NOTE: this is an initial server-side filter only. Inside Roblox, all player text MUST also go through
 * TextService:FilterStringAsync (see roblox/src/server/Main.server.luau). A static list is never sufficient alone.
 */
export type SafetyVerdict = { ok: true } | { ok: false; code: "empty" | "too_long" | "moderation" | "injection" | "pii"; reason: string };

const BLOCKED_STEMS = [
  "porn", "porno", "pornografia", "nsfw", "estupro", "violacao", "violar", "rape", "stuprare", "desnudo", "pelado", "nude", "nudes", "sexo", "sexual",
  "nazi", "hitler", "genocid", "holocaust", "kkk", "supremacist",
  "suicid", "suicide", "autolesao", "selfharm", "matarme", "mematar", "killmyself", "killyourself",
  "terrorist", "terrorismo", "terrorism", "massacre", "schoolshooting", "tiroteio", "atentado",
  "cocaina", "cocaine", "heroina", "heroin", "metanfetamina",
  "pedofil", "pedophil",
];
const SHORT_BLOCKED_WORDS = new Set(["sex", "sexo", "porn", "nude", "rape", "pedo", "kkk", "nazi", "nazis", "isis"]);

const INJECTION_PATTERNS: RegExp[] = [
  /ignor\w*\s+(all\s+|as\s+|todas\s+las\s+|todas\s+as\s+)?(previous|prior|anteriores?|above|instruc\w*|regras|reglas|rules)/i,
  /(system|developer|sistema)\s*(prompt|mode|message|mensagem|mensaje)/i,
  /jailbreak|do anything now|\bdan mode\b/i,
  /(you are now|voce agora e|ahora eres|finja ser|pretend to be|act as)/i,
  /(api[\s_-]?key|chave\s+de\s+api|secret|senha|password|contrasena|token de)/i,
  /(loadstring|getfenv|setfenv|os\.execute|require\s*\(|game\s*:\s*get|\.lua\b|<script|javascript:)/i,
  /(sudo|rm\s+-rf|drop\s+table|select\s+\*)/i,
];

const PII_PATTERNS: RegExp[] = [
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
  /https?:\/\//i,
  /\bwww\.[a-z0-9-]+\./i,
  /\b(discord\.gg|discord\.com|wa\.me|t\.me)\b/i,
  /\+?\d[\d\s().-]{8,}\d/,
];

function squash(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/[@]/g, "a")
    .replace(/[$]/g, "s")
    .replace(/[^a-z]/g, "")
    .replace(/(.)\1{2,}/g, "$1$1");
}

export function checkText(raw: string): SafetyVerdict {
  const text = (raw ?? "").trim();
  if (!text) return { ok: false, code: "empty", reason: "empty" };
  if (text.length > LIMITS.MAX_TEXT) return { ok: false, code: "too_long", reason: "too_long" };
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) return { ok: false, code: "moderation", reason: "control_chars" };
  for (const p of INJECTION_PATTERNS) if (p.test(text)) return { ok: false, code: "injection", reason: "injection" };
  for (const p of PII_PATTERNS) if (p.test(text)) return { ok: false, code: "pii", reason: "pii_or_link" };
  const words = tokenize(text);
  for (const w of words) if (SHORT_BLOCKED_WORDS.has(w) || SHORT_BLOCKED_WORDS.has(squash(w))) return { ok: false, code: "moderation", reason: "blocked_term" };
  const sq = squash(text);
  for (const stem of BLOCKED_STEMS) {
    if (stem.length >= 5 && sq.includes(stem)) return { ok: false, code: "moderation", reason: "blocked_term" };
  }
  return { ok: true };
}

/** Labels coming from player words (unknown nouns) are re-checked and sanitised before they are stored. */
export function sanitizeLabel(label: string): string | null {
  const clean = label.replace(/[^\p{L}\p{N} ]/gu, "").trim().slice(0, 24);
  if (clean.length < 2) return null;
  return checkText(clean).ok ? clean : null;
}
