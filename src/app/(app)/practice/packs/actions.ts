"use server";

// RR-425 G4 · a pack task is submitted here (RR-450: with an answer of at least MIN_PACK_WORDS words, never an empty reveal). Nothing is stored and no AI or paid service is called: only now
// does the server return the unit's model view. The model answer is not in the page before this call.

import { requireUser } from "@/lib/auth";
import { allPackUnits, type Block } from "@/lib/rr425/packs";
import { MIN_PACK_WORDS, packWords } from "@/lib/rr425/pack-answer";

export type PackResult = { ok: true; model: Block[] } | { ok: false; error: string };
const UNITS = new Map(allPackUnits().map((u) => [u.id, u]));

export async function revealPack(unitId: string, _prev: PackResult | null, form: FormData): Promise<PackResult> {
  await requireUser();
  const u = UNITS.get(unitId);
  if (!u) return { ok: false, error: "This task does not exist." };
  const answer = String(form.get("answer") ?? "");
  if (answer.length > 8000) return { ok: false, error: "That text is too long." };
  if (packWords(answer) < MIN_PACK_WORDS) return { ok: false, error: `Write your answer first (at least ${MIN_PACK_WORDS} words); then the model answer appears.` };
  return { ok: true, model: u.model };
}
