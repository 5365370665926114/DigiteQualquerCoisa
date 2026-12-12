"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ABILITY_KEYS, COMPONENT_KEYS, DISASTER_KEYS, ENTITIES, GROUND_MATERIALS, WEATHER_KEYS } from "@/reality/catalog";
import { TITLES, xpForLevel } from "@/reality/progression";
import { term } from "@/reality/messages";
import type { Lang } from "@/reality/types";
import { UI, type UiKey } from "@/client/ui";

export interface Profile { name: string; xp: number; coins: number; commands: number; level: number; title: string; discoveries: string[] }
export interface SettingsState { lang: Lang; reduceMotion: boolean; reduceFlashes: boolean; shake: boolean; quality: "auto" | "low" | "medium" | "high"; uiScale: number; volume: number }
interface Idea { id: number; text: string; author: string; likes: number; liked: boolean; mine: boolean }

export function Modal({ title, onClose, children, closeLabel }: { title: string; onClose: () => void; children: ReactNode; closeLabel: string }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#0b1426]/70 p-3 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="ta-pop max-h-[88vh] w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-[#142036] text-[#F5F7FC] shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
          <h2 className="text-lg font-extrabold tracking-wide">{title}</h2>
          <button className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold hover:bg-white/20" onClick={onClose}>{closeLabel} ✕</button>
        </div>
        <div className="max-h-[76vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

const tt = (lang: Lang) => (k: UiKey) => UI[lang][k];

export function BookPanel({ profile, lang, onClose }: { profile: Profile | null; lang: Lang; onClose: () => void }) {
  const t = tt(lang);
  const got = new Set(profile?.discoveries ?? []);
  const groups: { title: string; items: { key: string; label: string; glyph: string }[] }[] = [
    { title: "Entities", items: ENTITIES.filter((e) => e.key !== "mystery").map((e) => ({ key: `entity:${e.key}`, label: e.names[lang === "pt" ? 0 : lang === "en" ? 1 : 2], glyph: e.glyph })) },
    { title: "Abilities", items: ABILITY_KEYS.map((k) => ({ key: `ability:${k}`, label: term(lang, "ability", k), glyph: "⚡" })) },
    { title: "Components", items: COMPONENT_KEYS.map((k) => ({ key: `component:${k}`, label: term(lang, "component", k), glyph: "🧩" })) },
    { title: "Weather", items: WEATHER_KEYS.map((k) => ({ key: `weather:${k}`, label: term(lang, "weather", k), glyph: "🌦️" })) },
    { title: "Events", items: DISASTER_KEYS.map((k) => ({ key: `disaster:${k}`, label: term(lang, "disaster", k), glyph: "🌪️" })) },
    { title: "Materials", items: GROUND_MATERIALS.map((k) => ({ key: `material:${k}`, label: term(lang, "material", k), glyph: "🧱" })) },
    { title: "Secrets", items: ["golden_universe", "giant_reality", "inverted_world", "the_nothing", "reality_error"].map((k) => ({ key: `secret:${k}`, label: term(lang, "secret", k), glyph: "🗝️" })) },
  ];
  const total = groups.reduce((a, g) => a + g.items.length, 0);
  const have = groups.reduce((a, g) => a + g.items.filter((i) => got.has(i.key)).length, 0);
  return (
    <Modal title={`📖 ${t("book")} — ${have}/${total} ${t("discovered")}`} onClose={onClose} closeLabel={t("close")}>
      {groups.map((g) => (
        <section key={g.title} className="mb-4">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-[#38A8FF]">{g.title} · {g.items.filter((i) => got.has(i.key)).length}/{g.items.length}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {g.items.map((i) => {
              const ok = got.has(i.key);
              return (
                <div key={i.key} title={ok ? i.label : t("locked")} className={`rounded-xl border px-2 py-2 text-center text-xs ${ok ? "border-[#36CF83]/50 bg-[#36CF83]/10" : "border-white/10 bg-white/5 opacity-50"}`}>
                  <div className="text-2xl">{ok ? i.glyph : "❔"}</div>
                  <div className="truncate font-semibold">{ok ? i.label : "???"}</div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </Modal>
  );
}

export function GalleryPanel({ clientId, lang, onClose, onTry }: { clientId: string; lang: Lang; onClose: () => void; onTry: (text: string) => void }) {
  const t = tt(lang);
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/gallery?clientId=${clientId}`);
      const j = (await r.json()) as { ideas?: Idea[] };
      setIdeas(j.ideas ?? []);
    } catch {
      setErr(t("offline"));
    }
  }, [clientId, t]);
  useEffect(() => {
    void load();
  }, [load]);
  const like = async (id: number) => {
    await fetch("/api/gallery", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId, action: "like", id }) });
    void load();
  };
  return (
    <Modal title={`🔥 ${t("gallery")}`} onClose={onClose} closeLabel={t("close")}>
      {err && <p className="text-[#FF5869]">{err}</p>}
      {ideas && ideas.length === 0 && <p className="text-white/70">{t("empty")} ⭐ {t("share")}</p>}
      <ul className="space-y-2">
        {ideas?.map((i) => (
          <li key={i.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">“{i.text}”</p>
              <p className="text-xs text-white/60">{t("by")} {i.author}</p>
            </div>
            <button disabled={i.liked || i.mine} onClick={() => like(i.id)} className="rounded-full bg-[#FF5869]/20 px-3 py-1 text-sm font-bold disabled:opacity-50" aria-label={t("like")}>❤ {i.likes}</button>
            <button onClick={() => onTry(i.text)} className="rounded-full bg-[#FFD43B] px-3 py-1 text-sm font-extrabold text-[#142036]">{t("tryIt")}</button>
          </li>
        ))}
      </ul>
      <button onClick={load} className="mt-4 rounded-full bg-white/10 px-4 py-1 text-sm font-bold">{t("refresh")}</button>
    </Modal>
  );
}

export function ProfilePanel({ profile, lang, onClose, onRename }: { profile: Profile | null; lang: Lang; onClose: () => void; onRename: (n: string) => void }) {
  const t = tt(lang);
  const [name, setName] = useState(profile?.name ?? "");
  const lvl = profile?.level ?? 1;
  const cur = xpForLevel(lvl);
  const next = xpForLevel(lvl + 1);
  const pct = profile ? Math.min(100, Math.round(((profile.xp - cur) / (next - cur)) * 100)) : 0;
  return (
    <Modal title={`🧑 ${t("profile")}`} onClose={onClose} closeLabel={t("close")}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex-1 text-sm font-semibold">{t("yourName")}
          <input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-white/15 bg-[#0e1a2e] px-3 py-2 text-base outline-none focus:border-[#FFD43B]" />
        </label>
        <button onClick={() => onRename(name)} className="rounded-xl bg-[#38A8FF] px-4 py-2 font-extrabold text-[#0b1426]">{t("saveName")}</button>
      </div>
      <div className="mt-5 rounded-2xl bg-white/5 p-4">
        <div className="flex items-baseline justify-between"><span className="text-2xl font-black text-[#FFD43B]">{t("level")} {lvl}</span><span className="font-bold text-[#9565F5]">{profile?.title ?? "Dreamer"}</span></div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#36CF83] to-[#38A8FF]" style={{ width: `${pct}%` }} /></div>
        <p className="mt-1 text-xs text-white/60">{profile?.xp ?? 0} {t("xp")} · {next - (profile?.xp ?? 0)} → {t("level")} {lvl + 1}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm"><div className="rounded-xl bg-white/5 p-3">🪙 {profile?.coins ?? 0} {t("coins")}</div><div className="rounded-xl bg-white/5 p-3">💡 {profile?.commands ?? 0} {t("commands")}</div></div>
      </div>
      <h3 className="mt-5 text-xs font-bold uppercase tracking-widest text-[#38A8FF]">{t("titles")}</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {TITLES.map((x) => (
          <span key={x.title} className={`rounded-full px-3 py-1 text-xs font-bold ${lvl >= x.level ? "bg-[#FFD43B] text-[#142036]" : "bg-white/10 text-white/50"}`}>{x.title} · {t("level")} {x.level}</span>
        ))}
      </div>
    </Modal>
  );
}

export function SettingsPanel({ s, onChange, onClose }: { s: SettingsState; onChange: (n: SettingsState) => void; onClose: () => void }) {
  const t = tt(s.lang);
  const toggle = (k: "reduceMotion" | "reduceFlashes" | "shake", label: string) => (
    <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3">
      <span className="font-semibold">{label}</span>
      <input type="checkbox" className="h-5 w-5 accent-[#FFD43B]" checked={s[k]} onChange={(e) => onChange({ ...s, [k]: e.target.checked })} />
    </label>
  );
  return (
    <Modal title={`⚙️ ${t("settings")}`} onClose={onClose} closeLabel={t("close")}>
      <div className="space-y-2">
        <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3"><span className="font-semibold">{t("language")}</span>
          <select value={s.lang} onChange={(e) => onChange({ ...s, lang: e.target.value as Lang })} className="rounded-lg bg-[#0e1a2e] px-2 py-1">
            <option value="pt">Português</option><option value="en">English</option><option value="es">Español</option>
          </select></label>
        {toggle("reduceMotion", t("reduceMotion"))}
        {toggle("reduceFlashes", t("reduceFlashes"))}
        {toggle("shake", t("shake"))}
        <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3"><span className="font-semibold">{t("quality")}</span>
          <select value={s.quality} onChange={(e) => onChange({ ...s, quality: e.target.value as SettingsState["quality"] })} className="rounded-lg bg-[#0e1a2e] px-2 py-1">
            <option value="auto">{t("auto")}</option><option value="low">{t("low")}</option><option value="medium">{t("medium")}</option><option value="high">{t("high")}</option>
          </select></label>
        <label className="flex items-center justify-between gap-4 rounded-xl bg-white/5 px-4 py-3"><span className="font-semibold">{t("uiScale")}</span>
          <input type="range" min={0.85} max={1.3} step={0.05} value={s.uiScale} onChange={(e) => onChange({ ...s, uiScale: Number(e.target.value) })} className="w-40 accent-[#38A8FF]" /></label>
        <label className="flex items-center justify-between gap-4 rounded-xl bg-white/5 px-4 py-3"><span className="font-semibold">{t("volume")}</span>
          <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => onChange({ ...s, volume: Number(e.target.value) })} className="w-40 accent-[#36CF83]" /></label>
      </div>
    </Modal>
  );
}

export function HelpPanel({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const t = tt(lang);
  return (
    <Modal title={`❓ ${t("help")}`} onClose={onClose} closeLabel={t("close")}>
      <h3 className="font-extrabold text-[#FFD43B]">{t("howTitle")}</h3>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-white/85"><li>{t("how1")}</li><li>{t("how2")}</li><li>{t("how3")}</li><li>{t("how4")}</li></ol>
      <h3 className="mt-5 font-extrabold text-[#38A8FF]">{t("controls")}</h3>
      <ul className="mt-2 space-y-1 text-sm text-white/85"><li>⌨️ {t("ctrl1")}</li><li>✨ {t("ctrl2")}</li><li>📱 {t("ctrl3")}</li></ul>
      <h3 className="mt-5 font-extrabold text-[#FF5869]">{t("limits")}</h3>
      <ul className="mt-2 space-y-1 text-sm text-white/85"><li>• {t("limit1")}</li><li>• {t("limit2")}</li><li>• {t("hostOnly")}</li></ul>
      <h3 className="mt-5 font-extrabold text-[#9565F5]">{t("credits")}</h3>
      <p className="mt-2 text-sm text-white/85">{t("creditsText")}</p>
    </Modal>
  );
}
