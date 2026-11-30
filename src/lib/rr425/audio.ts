/**
 * RR-425 G5 · free pre-rendered Comprensión-auditiva audio with Edge voices. No key, no account, no cost.
 *
 * A clip is a list of LINES, each spoken by one voice. A line's text is exactly the script's text with the speaker label taken off
 * ("MUJER: Hola" → "Hola"); nothing is reworded, added or dropped. A clip's id is the sha256 of its lines (voice + text), so changed
 * text can never play an old clip.
 *
 * VOICES (what the free service really offers, listed 30 Nov 2026): es-ES has two female voices (Elvira, Ximena) and ONE male
 * (Álvaro); es-MX, es-AR and es-CO have one female and one male each. European Spanish is the default: the first two women of a
 * clip speak es-ES, the first man speaks es-ES; any further speaker of that gender gets a Latin-American voice (DELE audio uses
 * varieties of Spanish). So every speaker of a clip has his or her own voice and no voice is pitch-shifted.
 *
 * GENDER comes from the role: a gendered noun (MUJER, ENTREVISTADORA, EMPLEADO …), a first name (LUCÍA, ANDRÉS …), or, for a word
 * that is the same in both genders (VOZ, RECEPCIONISTA, CONFERENCIANTE …), the script's own words ("la conferenciante", "a una
 * mujer"). When nothing says it, the speaker is given the gender opposite to the other speaker of the clip (so the two voices
 * differ), or, alone, a fixed choice by the clip's key; such a speaker is marked `genderBy: "rule"` and counted in the report.
 * Pure: no network, no file access.
 */
import { createHash } from "node:crypto";

export type Gender = "F" | "M";
/** European Spanish voices first; the Latin-American voices serve the extra speakers of one gender */
export const ES_VOICES: Record<Gender, string[]> = { F: ["es-ES-ElviraNeural", "es-ES-XimenaNeural"], M: ["es-ES-AlvaroNeural"] };
export const LATAM_VOICES: Record<Gender, string[]> = {
  F: ["es-MX-DaliaNeural", "es-AR-ElenaNeural", "es-CO-SalomeNeural"],
  M: ["es-MX-JorgeNeural", "es-AR-TomasNeural", "es-CO-GonzaloNeural"],
};

export type Line = { voice: string; text: string };
export type Speaker = { label: string; gender: Gender; genderBy: "role" | "name" | "script" | "live-voice" | "rule"; voice: string };
export type Clip = { id: string; lines: Line[]; speakers: Speaker[] };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const clipIdOf = (lines: Line[]) => sha(JSON.stringify(lines.map((l) => [l.voice, l.text]))).slice(0, 24);
export const spokenText = (lines: Line[]) => lines.map((l) => l.text).join("\n");

/** a speaker label: upper-case (accents too), spaces, digits, dots or hyphens, then ":", at a line start */
export const LABEL = /^([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ0-9 .'’\-]*?)\s*:\s+/;

const F_ROLE = new Set(["MUJER", "SEÑORA", "CHICA", "NIÑA", "MADRE", "ABUELA", "HIJA", "HERMANA", "AMIGA", "VECINA", "CLIENTA", "ENTREVISTADORA", "LOCUTORA", "PRESENTADORA", "EMPLEADA", "DEPENDIENTA", "CAMARERA", "CAJERA", "DIRECTORA", "PROFESORA", "ALUMNA", "MÉDICA", "DOCTORA", "ENFERMERA", "SECRETARIA", "ABOGADA", "INVESTIGADORA", "PSICÓLOGA", "SOCIÓLOGA", "CIENTÍFICA", "ESCRITORA", "ARQUITECTA", "COCINERA"]);
const M_ROLE = new Set(["HOMBRE", "SEÑOR", "CHICO", "NIÑO", "PADRE", "ABUELO", "HIJO", "HERMANO", "AMIGO", "VECINO", "CLIENTE", "ENTREVISTADOR", "LOCUTOR", "PRESENTADOR", "EMPLEADO", "DEPENDIENTE", "CAMARERO", "CAJERO", "DIRECTOR", "PROFESOR", "ALUMNO", "MÉDICO", "DOCTOR", "ENFERMERO", "SECRETARIO", "ABOGADO", "INVESTIGADOR", "PSICÓLOGO", "SOCIÓLOGO", "CIENTÍFICO", "ESCRITOR", "ARQUITECTO", "COCINERO", "CONDUCTOR", "NARRADOR"]);
/** the same word in both genders: the script must say which */
const EPICENE = /^(VOZ|RECEPCIONISTA|CONFERENCIANTE|PONENTE|PERIODISTA|GUÍA|TURISTA|ESTUDIANTE|PACIENTE|ARTISTA|ECONOMISTA|ASISTENTE|AGENTE|TESTIGO|COLEGA|JOVEN|ANUNCIO|MENSAJE|MEGAFONÍA|CONTESTADOR|RESPONSABLE|PORTAVOZ|ESPECIALISTA)$/;
const F_NAMES = new Set(["LUCÍA", "ELENA", "IRENE", "CLARA", "ANA", "NURIA", "SONIA", "TERESA", "MERCEDES", "BEATRIZ", "MARINA", "INÉS", "MARTA", "NATALIA", "BELÉN", "SILVIA", "EVA", "CARMEN", "PAULA", "ROCÍO", "ALBA", "ROSA", "LAURA", "SOFÍA", "MARÍA", "LOLA", "PILAR", "ISABEL", "CRISTINA", "SARA", "JULIA", "ANDREA", "MÓNICA", "PATRICIA", "RAQUEL", "LORENA", "VALERIA", "CAMILA", "MARISA", "CONCHA", "AMPARO", "VERÓNICA", "ESTHER", "LUISA", "OLGA", "NOELIA", "ALICIA", "GLORIA", "ROSARIO", "DOLORES", "ADRIANA", "XIMENA", "DALIA", "SALOMÉ"]);
const M_NAMES = new Set(["ANDRÉS", "RAÚL", "JAVIER", "PABLO", "DANIEL", "HÉCTOR", "IGNACIO", "JULIÁN", "RUBÉN", "FERNANDO", "ÓSCAR", "SERGIO", "ALBERTO", "MARCOS", "TOMÁS", "IVÁN", "DIEGO", "MARTÍN", "MANUEL", "CARLOS", "HUGO", "GONZALO", "LUIS", "PEDRO", "JORGE", "JOSÉ", "ANTONIO", "FRANCISCO", "MIGUEL", "ALEJANDRO", "DAVID", "ADRIÁN", "ÁLVARO", "ENRIQUE", "RAMÓN", "VÍCTOR", "JUAN", "ROBERTO", "RICARDO", "EDUARDO", "SANTIAGO", "MATEO", "LUCAS", "NICOLÁS", "SAMUEL", "GABRIEL", "EMILIO", "ARTURO", "FELIPE", "RAFAEL", "AHMED", "PACO", "PEPE", "NICO"]);

const lower = (s: string) => s.toLowerCase();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** the gender a role word itself gives (or null when the word is the same in both genders, or unknown) */
function wordGender(L: string): { g: Gender; by: Speaker["genderBy"] } | null {
  if (F_NAMES.has(L)) return { g: "F", by: "name" };
  if (M_NAMES.has(L)) return { g: "M", by: "name" };
  if (F_ROLE.has(L)) return { g: "F", by: "role" };
  if (M_ROLE.has(L)) return { g: "M", by: "role" };
  if (EPICENE.test(L)) return null;
  if (/(ORA|ERA|ADA|IDA|ARIA|ANA|ESA|ISA|INA|ICA|IONA|EZA|EFA)$/.test(L)) return { g: "F", by: "role" };
  if (/(OR|ERO|ADO|IDO|ARIO|ANO|ÉS|INO|ICO|IÓN|EZ|EFE)$/.test(L)) return { g: "M", by: "role" };
  if (/(ISTA|ANTE|ENTE)$/.test(L)) return null;
  if (/O$/.test(L)) return { g: "M", by: "role" };
  if (/A$/.test(L)) return { g: "F", by: "role" };
  return null;
}

/** the gender a role label itself gives: each of its words in turn ("Jueza jubilada", "estudiante_nuevo", "amiga1"), or null */
export function roleGender(label: string): { g: Gender; by: Speaker["genderBy"] } | null {
  const words = label.toUpperCase().replace(/[_\s]*\d+$/, "").trim().split(/[_\s]+/).filter(Boolean);
  for (const w of words) {
    const r = wordGender(w);
    if (r) return r;
  }
  return null;
}

/**
 * what the script says about an epicene role or a voice: "la conferenciante" / "una periodista" → F, "el conferenciante" → M; for a
 * one-speaker clip, the instruction's "a una mujer" / "a un hombre" (the label VOZ itself is a feminine NOUN, so "la voz" says nothing)
 */
export function scriptGender(label: string, context: string, alone: boolean): Gender | null {
  const word = label.replace(/\s+\d+$/, "");
  if (word !== "VOZ") {
    const w = esc(lower(word));
    const f = new RegExp(`(?<![\\p{L}])(la|una|esta|nuestra|vuestra)\\s+${w}(?![\\p{L}])`, "iu").test(context);
    const m = new RegExp(`(?<![\\p{L}])(el|un|este|nuestro|vuestro)\\s+${w}(?![\\p{L}])`, "iu").test(context);
    if (f && !m) return "F";
    if (m && !f) return "M";
  }
  if (alone) {
    const f = /(?<![\p{L}])(a una|una) (mujer|señora|chica|joven española|madre|abuela)(?![\p{L}])/iu.test(context);
    const m = /(?<![\p{L}])(a un|un) (hombre|señor|chico|padre|abuelo)(?![\p{L}])/iu.test(context);
    if (f && !m) return "F";
    if (m && !f) return "M";
  }
  return null;
}

const offsetOf = (key: string) => parseInt(sha(key).slice(0, 8), 16);

/**
 * each speaker (in order of first appearance) gets its own voice of its gender: the European-Spanish voices first (rotated by the
 * clip's key, so the two es-ES women alternate across clips), then the Latin-American ones
 */
export function assignVoices(speakers: { label: string; gender: Gender }[], key: string): Map<string, string> {
  const used: Record<Gender, number> = { F: 0, M: 0 };
  const out = new Map<string, string>();
  for (const s of speakers) {
    if (out.has(s.label)) continue;
    const es = ES_VOICES[s.gender];
    const la = LATAM_VOICES[s.gender];
    const k = used[s.gender]++;
    if (k < es.length) out.set(s.label, es[(offsetOf(key + s.gender) + k) % es.length]);
    else if (k - es.length < la.length) out.set(s.label, la[(offsetOf(key + s.gender + "la") + k - es.length) % la.length]);
    else throw new Error(`${key}: too many ${s.gender} speakers in one clip (${k + 1})`);
  }
  return out;
}

function finish(rows: { label: string; text: string }[], resolved: Speaker[], key: string): Clip {
  const voices = assignVoices(resolved, key);
  const lines = rows.map((r) => ({ voice: voices.get(r.label)!, text: r.text }));
  if (lines.some((l) => !l.text || !l.voice)) throw new Error(`${key}: a speaker turn with no words or no voice`);
  return { id: clipIdOf(lines), lines, speakers: resolved.map((s) => ({ ...s, voice: voices.get(s.label)! })) };
}

function resolve(labels: string[], context: string, key: string): Speaker[] {
  const alone = labels.length === 1;
  const out: Speaker[] = labels.map((label) => {
    const r = roleGender(label);
    if (r) return { label, gender: r.g, genderBy: r.by, voice: "" };
    const s = scriptGender(label, context, alone);
    return s ? { label, gender: s, genderBy: "script" as const, voice: "" } : { label, gender: "F" as Gender, genderBy: "rule" as const, voice: "" };
  });
  // nothing says it: opposite to a known speaker of the clip (two different voices), else a fixed choice by the clip's key
  for (const [i, s] of out.entries()) {
    if (s.genderBy !== "rule") continue;
    const known = out.find((o) => o.genderBy !== "rule");
    s.gender = known ? (known.gender === "F" ? "M" : "F") : offsetOf(key + i) % 2 === 0 ? "F" : "M";
  }
  return out;
}

/** a script with "LABEL: text" lines; a line without a label continues the speaker before it; no label at all = one voice ("VOZ") */
export function clipForScript(body: string, context: string, key: string): Clip {
  const rows: { label: string; text: string }[] = [];
  for (const raw of body.split("\n")) {
    const l = raw.trim();
    if (!l) continue;
    const own = LABEL.exec(l);
    if (own) rows.push({ label: own[1].trim(), text: l.slice(own[0].length).trim() });
    else rows.push({ label: rows.length ? rows[rows.length - 1].label : "VOZ", text: l });
  }
  if (!rows.length) throw new Error(`${key}: empty script`);
  const labels = [...new Set(rows.map((r) => r.label))];
  return finish(rows, resolve(labels, context, key), key);
}

/** DELE B2 writing pack: the lines after a "SKRIPT:" line (up to the next blank line followed by a heading), as written */
export function packScriptLines(md: string, at: number): string[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (let j = at + 1; j < lines.length; j++) {
    const l = lines[j];
    if (/^#{1,6}\s/.test(l)) break;
    if (l.trim()) out.push(l);
  }
  return out;
}

// ───────────────────────── the live bank (scripts/seed/a1–c2.ts + batch1.ts, the listening items) ─────────────────────────

/**
 * The live items tag each speaker with a VARIETY and a gender ("es-MX-female", "es-PE-male" …): AlmiSpanish's pan-Hispanic audio.
 * Each tag is honoured with that variety's free Edge voice (every one exists, listed 30 Nov 2026). Two speakers of one clip with
 * the same tag get two different voices (the second es-ES woman Ximena; otherwise a voice of another variety).
 */
export const VARIETY_VOICES: Record<string, Record<Gender, string[]>> = {
  "es-ES": ES_VOICES,
  "es-MX": { F: ["es-MX-DaliaNeural"], M: ["es-MX-JorgeNeural"] },
  "es-AR": { F: ["es-AR-ElenaNeural"], M: ["es-AR-TomasNeural"] },
  "es-CO": { F: ["es-CO-SalomeNeural"], M: ["es-CO-GonzaloNeural"] },
  "es-CL": { F: ["es-CL-CatalinaNeural"], M: ["es-CL-LorenzoNeural"] },
  "es-PE": { F: ["es-PE-CamilaNeural"], M: ["es-PE-AlexNeural"] },
  "es-VE": { F: ["es-VE-PaolaNeural"], M: ["es-VE-SebastianNeural"] },
};
const OPENAI_GENDER: Record<string, Gender | null> = { nova: "F", shimmer: "F", coral: "F", sage: "F", echo: "M", onyx: "M", fable: "M", ash: "M", alloy: null };
const TAG = /^(es-[A-Z]{2})-(female|male)$/;

/** a live speaker's variety and gender, from its own voice tag (or an old OpenAI voice name, or the role word) */
function liveSpeaker(s: { role: string; voice: string }, i: number): { label: string; gender: Gender; genderBy: Speaker["genderBy"]; variety: string } {
  const t = TAG.exec(s.voice);
  if (t) return { label: s.role, gender: t[2] === "female" ? "F" : "M", genderBy: "live-voice", variety: VARIETY_VOICES[t[1]] ? t[1] : "es-ES" };
  const g = OPENAI_GENDER[s.voice];
  if (g) return { label: s.role, gender: g, genderBy: "live-voice", variety: "es-ES" };
  const r = roleGender(s.role);
  return { label: s.role, gender: r?.g ?? (i % 2 ? "M" : "F"), genderBy: r ? r.by : "rule", variety: "es-ES" };
}

/**
 * A live item. Its turns: every "Role:" mark of its own speakers (the old on-demand path's split, any letter case); or, for a
 * two-speaker item written as a Spanish dialogue with dashes ("—Buenos días… —Un café, por favor."), every dash opens the next
 * turn and the two speakers alternate, the first listed speaker first (the old path read such an item in ONE voice). The dash
 * itself is punctuation and is not spoken; no word is changed. One speaker: one line.
 */
export function clipForLive(script: string, speakers: { role: string; voice: string }[], key: string): Clip {
  const sp = speakers.map(liveSpeaker);
  if (!sp.length) sp.push({ label: "VOZ", gender: offsetOf(key) % 2 === 0 ? "F" : "M", genderBy: "rule", variety: "es-ES" });
  let rows: { label: string; text: string }[] = [];
  if (sp.length >= 2) {
    const re = new RegExp(`(${sp.map((s) => esc(s.label)).join("|")})\\s*:\\s*`, "gi");
    const marks: { role: string; at: number; end: number }[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(script)) !== null) marks.push({ role: sp.find((s) => s.label.toLowerCase() === m![1].toLowerCase())!.label, at: m.index, end: m.index + m[0].length });
    if (marks.length >= 2) {
      const pre = script.slice(0, marks[0].at).trim();
      if (pre) rows.push({ label: sp[0].label, text: pre });
      marks.forEach((mk, i) => {
        const text = script.slice(mk.end, i + 1 < marks.length ? marks[i + 1].at : script.length).trim();
        if (text) rows.push({ label: mk.role, text });
      });
    } else if (sp.length === 2 && /^\s*—/.test(script)) {
      const turns = script.split("—").map((x) => x.trim()).filter(Boolean);
      rows = turns.map((text, i) => ({ label: sp[i % 2].label, text }));
    }
  }
  if (!rows.length) rows = [{ label: sp[0].label, text: script.trim() }];
  // voices: each speaker its own tag's voice; a second speaker on the same voice takes the next free voice of its gender
  const taken = new Set<string>();
  const voiceOf = new Map<string, string>();
  for (const s of sp.filter((x) => rows.some((r) => r.label === x.label))) {
    const pool = [...VARIETY_VOICES[s.variety][s.gender], ...ES_VOICES[s.gender], ...LATAM_VOICES[s.gender]];
    const v = pool.find((x) => !taken.has(x));
    if (!v) throw new Error(`${key}: no free voice for ${s.label}`);
    taken.add(v);
    voiceOf.set(s.label, v);
  }
  const lines = rows.map((r) => ({ voice: voiceOf.get(r.label)!, text: r.text }));
  if (lines.some((l) => !l.text || !l.voice)) throw new Error(`${key}: a speaker turn with no words or no voice`);
  const used: Speaker[] = sp.filter((s) => voiceOf.has(s.label)).map((s) => ({ label: s.label, gender: s.gender, genderBy: s.genderBy, voice: voiceOf.get(s.label)! }));
  return { id: clipIdOf(lines), lines, speakers: used };
}

export const testClipKey = (exam: string, test: number, tarea: number, text: number) => `${exam}-t${test}-tarea${tarea}-text${text + 1}`;
export const packClipKey = (exam: string, n: number) => `${exam}-pack-skript${n}`;
export const liveKey = (level: string, title: string) => `live:${level}:${title}`;
export const clipUrl = (id: string) => `/audio/spanish/${id}.mp3`;
