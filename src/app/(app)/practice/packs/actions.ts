"use server";

// RR-425 G4 · a pack task is submitted (or simply revealed) here. Nothing is stored and no AI or paid service is called: only now
// does the server return the unit's model view. The model answer is not in the page before this call.

import { requireUser } from "@/lib/auth";
import { allPackUnits, type Block } from "@/lib/rr425/packs";

export type PackResult = { ok: true; model: Block[] } | { ok: false; error: string };
const UNITS = new Map(allPackUnits().map((u) => [u.id, u]));

export async function revealPack(unitId: string, _prev: PackResult | null, form: FormData): Promise<PackResult> {
  await requireUser();
  const u = UNITS.get(unitId);
  if (!u) return { ok: false, error: "This task does not exist." };
  if (String(form.get("answer") ?? "").length > 8000) return { ok: false, error: "That text is too long." };
  return { ok: true, model: u.model };
}
