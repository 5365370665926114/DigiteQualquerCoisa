import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { galleryIdeas, ideaLikes, profiles } from "@/db/schema";
import { checkText } from "@/reality/safety";
import { detectLanguage, normalizeText, tokenize } from "@/reality/text";
import { cleanName, clientIp, isClientId, rateLimit } from "@/server/guards";

export const dynamic = "force-dynamic";

/** Trending Ideas: moderated, deduplicated, one like per profile, no free-form chat (ideas are game commands only). */
export async function GET(req: Request) {
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!isClientId(clientId)) return Response.json({ error: "bad_request" }, { status: 400 });
  if (!rateLimit(`gal:${clientIp(req)}`, 30, 10_000).ok) return Response.json({ error: "rate_limited" }, { status: 429 });
  const rows = await db.select().from(galleryIdeas).orderBy(desc(galleryIdeas.likes), desc(galleryIdeas.createdAt)).limit(30);
  const mine = await db.select({ id: ideaLikes.ideaId }).from(ideaLikes).where(eq(ideaLikes.clientId, clientId));
  const liked = new Set(mine.map((m) => m.id));
  return Response.json({
    ideas: rows.map((r) => ({ id: r.id, text: r.text, language: r.language, author: r.authorName, likes: r.likes, liked: liked.has(r.id), mine: r.authorId === clientId })),
  });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const clientId = body.clientId;
  if (!isClientId(clientId)) return Response.json({ error: "bad_request" }, { status: 400 });
  if (!rateLimit(`galw:${clientIp(req)}:${clientId}`, 10, 60_000).ok) return Response.json({ error: "rate_limited" }, { status: 429 });
  const prof = await db.select().from(profiles).where(eq(profiles.clientId, clientId)).limit(1);
  if (!prof[0] || prof[0].commands < 1) return Response.json({ error: "play_first" }, { status: 403 });

  if (body.action === "share") {
    const text = typeof body.text === "string" ? body.text.trim().slice(0, 140) : "";
    const verdict = checkText(text);
    if (!verdict.ok) return Response.json({ error: "rejected" }, { status: 422 });
    const norm = normalizeText(text);
    const inserted = await db
      .insert(galleryIdeas)
      .values({ norm, text, language: detectLanguage(tokenize(text)), authorName: cleanName(prof[0].name, clientId), authorId: clientId })
      .onConflictDoNothing()
      .returning({ id: galleryIdeas.id });
    return Response.json({ ok: true, duplicate: inserted.length === 0 });
  }
  if (body.action === "like" && typeof body.id === "number" && Number.isInteger(body.id)) {
    const idea = await db.select().from(galleryIdeas).where(eq(galleryIdeas.id, body.id)).limit(1);
    if (!idea[0]) return Response.json({ error: "not_found" }, { status: 404 });
    if (idea[0].authorId === clientId) return Response.json({ error: "own_idea" }, { status: 422 });
    await db.insert(ideaLikes).values({ ideaId: body.id, clientId }).onConflictDoNothing();
    await db.update(galleryIdeas).set({ likes: sql`(select count(*) from ${ideaLikes} where ${ideaLikes.ideaId} = ${body.id})` }).where(eq(galleryIdeas.id, body.id));
    return Response.json({ ok: true });
  }
  return Response.json({ error: "bad_action" }, { status: 400 });
}
