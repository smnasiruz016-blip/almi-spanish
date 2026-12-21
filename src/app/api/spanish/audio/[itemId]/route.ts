// Comprensión-auditiva audio. RR-425 (G5): every clip is PRE-RENDERED with free Edge voices (European Spanish by default; the live
// items in the variety their authors tagged) and listen-checked offline; this route makes NO paid call and generates nothing. It
// finds the clip for the item's own script (for a whole test: ?teil=N&text=I) and redirects to the static file only when that clip
// passed its listen check; otherwise "Audio unavailable". The script itself (which would give the answers away) never reaches the
// client. (Before RR-425 this route called paid OpenAI TTS on every play.)
//
// RR-397: free part kept — Listening is free for every signed-in account; this route reads audio aloud and scores nothing.

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ccseClipFor, clipFor, servedUrl } from "@/lib/rr425/clip-for-item";
import { TEST_TOPIC } from "@/lib/rr425/format";
import { MOCK_TOPIC } from "@/lib/rr481/topics";
import { servedItem } from "@/lib/spanish/degame";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ itemId: string }> }): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  }
  const { itemId } = await ctx.params;

  // a live listening item, or an RR-425 whole test (DELE C2 Prueba 1 carries reading AND listening under one skill); RR-481: a CCSE
  // question (its read-aloud) or a mock writing tarea with a recording (DELE B2 Tarea 1)
  // RR-495b: a CCSE read-aloud reads the options in the SERVED order, "A. … B. …" as the learner sees them
  const item = servedItem(await prisma.spanishItem.findFirst({
    where: { id: itemId, active: true, OR: [{ skill: "COMPRENSION_AUDITIVA" }, { topicTag: TEST_TOPIC }, { examFamily: "CCSE" }, { topicTag: MOCK_TOPIC }] },
  }));
  if (!item) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const q = new URL(req.url).searchParams;
  const teil = q.has("teil") ? Number(q.get("teil")) : undefined;
  const text = q.has("text") ? Number(q.get("text")) : undefined;
  // RR-481 gap 6: ?read=1 (a CCSE bank question) or ?teil=N&item=ID (one question of a whole CCSE test) = the read-aloud
  const read = q.get("read") === "1" || q.has("item");
  const url = servedUrl(read ? ccseClipFor(item, teil, q.get("item") ?? undefined) : clipFor(item, teil, text));
  if (!url) {
    return NextResponse.json({ ok: false, error: "Audio unavailable" }, { status: 404 });
  }
  return NextResponse.redirect(new URL(url, req.url), { status: 302, headers: { "Cache-Control": "private, no-store" } });
}
