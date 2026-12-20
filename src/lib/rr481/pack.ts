/**
 * RR-481 · the 2026-12 AlmiSpanish pack (DELE A2/B1/B2: 2 full mocks each; CCSE-N01..N60), shipped byte for byte from
 * C:\Projects\_handoffs\factory\AlmiSpanish\pack2026\SPANISH_mocks_pack.json (after the 19 Dec blind key check: 412/412 keys agree,
 * one ambiguous sentence fixed in DA2-M02 CL T3). md5 pinned below: a different file is a STOP, never a silent fix. Types only for
 * the fields AlmiSpanish uses.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const PACK_FILE = join(process.cwd(), "src", "content", "rr481", "SPANISH_mocks_pack.json");
export const PACK_MD5 = "fb47058ff6d77fa55428c30a05233df4";

export type PSpeaker = { locale: string; gender: string; edge_voice: string };
export type PAudio = { id: string; plays: number; speakers: Record<string, PSpeaker>; script: { speaker: string; text: string }[]; words?: number; est_duration_s?: number };
export type PItem = { n: number; stem?: string; options?: Record<string, string>; key: string; reason_es: string };
export type PModel = { level: string; text: string; words?: number; notes_es?: string };
export type PTarea = {
  tarea: number;
  type: string;
  instructions: string;
  texts?: { id: string; text: string; words?: number; type?: string }[];
  audios?: PAudio[];
  items?: PItem[];
  options?: unknown;
  statements?: Record<string, string>;
  fragments?: Record<string, string>;
  persons?: { id: string; text: string; name?: string }[];
  ads?: { id: string; text: string }[];
  theme?: string;
  // writing
  input?: { id: string; text: string; words?: number };
  audio?: PAudio;
  prompt?: string;
  points?: string[];
  models?: PModel[];
  word_range?: number[] | string;
  // speaking
  duration_min?: string;
  prepared?: boolean;
  photo_brief?: string;
  photo_options?: { option: string; photo_brief: string }[];
  situation?: string;
  candidate_points?: string[];
  interviewer_questions?: string[];
  follow_up_questions?: string[];
  model?: PModel;
  model_dialogue?: { speaker: string; text: string }[];
  notes_es?: string;
};
export type PPrueba = { prueba: "CL" | "CA" | "EIE" | "EIO"; name: string; time_min: number; items?: number; prep_min?: number; prep_note?: string; tareas: PTarea[] };
export type PMock = { id: string; level: "A2" | "B1" | "B2"; title: string; scoring: string; pruebas: PPrueba[] };
export type PCcse = { id: string; area: string; area_name: string; format: string; stem: string; options: Record<string, string>; key: string; explanation_en: string };
export type Pack = { meta: Record<string, string>; mocks: PMock[]; ccse: { count: number; status: string; exam_format: string; items: PCcse[] } };

export function packBytes(file = PACK_FILE): Buffer {
  return readFileSync(file);
}
export const md5 = (b: Buffer | string) => createHash("md5").update(b).digest("hex");

/** the pack, after its md5 check (STOP on any other file) */
export function loadPack(file = PACK_FILE): Pack {
  const b = packBytes(file);
  const got = md5(b);
  if (got !== PACK_MD5) throw new Error(`STOP: ${file} has md5 ${got}, pinned ${PACK_MD5} (the pack changed: nothing is read from it)`);
  return JSON.parse(b.toString("utf8")) as Pack;
}
