import type { Lang } from "./types";

/** Lowercase, strip accents/punctuation. Commas are preserved as separate "," tokens. */
export function tokenize(input: string): string[] {
  const n = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/,/g, " , ")
    .replace(/[-_']/g, " ")
    .replace(/[^a-z0-9, ]/g, " ");
  return n.split(/\s+/).filter(Boolean);
}

export function normalizeText(input: string): string {
  return tokenize(input).join(" ");
}

/** Optimal-string-alignment distance (Damerau-Levenshtein restricted). */
export function osa(a: string, b: string): number {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (Math.abs(al - bl) > 2) return 3;
  const d: number[][] = [];
  for (let i = 0; i <= al; i++) {
    d[i] = [i];
  }
  for (let j = 0; j <= bl; j++) d[0][j] = j;
  for (let i = 1; i <= al; i++) {
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[al][bl];
}

export function sortedLetters(s: string): string {
  return s.split("").sort().join("");
}

export function singularCandidates(t: string): string[] {
  const out: string[] = [];
  if (t.endsWith("oes")) out.push(t.slice(0, -3) + "ao");
  if (t.endsWith("aes")) out.push(t.slice(0, -3) + "ao");
  if (t.endsWith("ns")) out.push(t.slice(0, -2) + "m");
  if (t.endsWith("res") || t.endsWith("ses") || t.endsWith("zes")) out.push(t.slice(0, -2));
  if (t.endsWith("les")) out.push(t.slice(0, -2));
  if (t.endsWith("ies")) out.push(t.slice(0, -3) + "y");
  if (t.endsWith("es")) out.push(t.slice(0, -2));
  if (t.endsWith("s")) out.push(t.slice(0, -1));
  return out;
}

const NUMBER_WORDS: Record<string, number> = {
  dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
  quinze: 15, vinte: 20, trinta: 30, cem: 100,
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  fifteen: 15, twenty: 20, thirty: 30, hundred: 100,
  uno: 1, dos: 2, cuatro: 4, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15, veinte: 20, treinta: 30, cien: 100,
};

export function parseNumber(t: string | undefined): number | null {
  if (!t) return null;
  if (/^\d{1,4}$/.test(t)) return parseInt(t, 10);
  return NUMBER_WORDS[t] ?? null;
}

export const STOPWORDS = new Set(
  ("um uma uns umas o a os as de do da dos das em no na nos nas com para por que e ou me se meu minha seu sua " +
    "the an of in on at to for with and or my your into onto " +
    "el la los las un una unos unas del al en con y mi tu su lo " +
    "agora now ahora por favor please pls plz porfavor favor ai aqui here alli ali there pra pro").split(" "),
);

const MARKERS: Record<Lang, string[]> = {
  pt: ["crie", "criar", "faca", "quero", "uma", "um", "voce", "ele", "ela", "gigante", "chao", "casa", "com", "para", "nao", "tudo", "todos", "deixe", "pinte", "transforme", "cidade", "gato", "cachorro", "quando", "dez", "cinco", "dragao", "ceu", "agua", "chuva", "virar", "voar", "dê", "de", "em", "na", "no", "andares", "muito", "mais"],
  en: ["create", "make", "want", "the", "give", "turn", "into", "with", "and", "giant", "ground", "house", "when", "every", "fly", "it", "me", "cat", "dog", "build", "rain", "sky", "floors", "bigger", "please", "change", "paint", "all", "everything"],
  es: ["crea", "crear", "haz", "hacer", "quiero", "una", "un", "los", "las", "el", "con", "para", "gigante", "suelo", "casa", "cuando", "cada", "volar", "dame", "ponle", "convierte", "convertir", "ciudad", "gato", "perro", "lluvia", "cielo", "pisos", "todo", "todos", "muy", "mas"],
};

export function detectLanguage(tokens: string[]): Lang {
  const score: Record<Lang, number> = { pt: 0, en: 0, es: 0 };
  const set = tokens.filter((t) => t !== ",");
  for (const lang of Object.keys(MARKERS) as Lang[]) {
    const m = new Set(MARKERS[lang]);
    for (const t of set) if (m.has(t)) score[lang]++;
  }
  // distinguishing tokens
  for (const t of set) {
    if (["crie", "faca", "uma", "nao", "voce", "ele", "ela", "deixe", "pinte", "andares", "chao", "agora", "virar"].includes(t)) score.pt += 1;
    if (["crea", "haz", "quiero", "una", "suelo", "cuando", "pisos", "dame", "ponle", "convierte"].includes(t)) score.es += 1;
    if (["the", "make", "create", "want", "give", "into", "floors", "it", "when"].includes(t)) score.en += 1;
  }
  const best = (Object.keys(score) as Lang[]).sort((a, b) => score[b] - score[a])[0];
  return score[best] === 0 ? "en" : best;
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
