/**
 * RR-425 G5 · the listen check's judgement, the same pass rule as RR-420 and RR-423: offline faster-whisper wrote down what each clip
 * SAYS; a clip passes when the transcript holds at least LISTEN_MIN_RECALL of the script's words, in order, AND no run of more than
 * LISTEN_MAX_GAP script words is missing (a cut-off line leaves a long run missing even when the recall is high).
 *
 * Normalisation, the same on both sides: lower case, accents taken off; punctuation and hyphens split words; numbers become Spanish
 * words ("1.500" → "mil quinientos", "30" → "treinta", "06" → "cero seis"), "€" → "euros", "%" → "por ciento", "km" → "kilometros".
 * Pure.
 */
export const LISTEN_MIN_RECALL = 0.85;
export const LISTEN_MAX_GAP = 6;

const U = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciseis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidos", "veintitres", "veinticuatro", "veinticinco", "veintiseis", "veintisiete", "veintiocho", "veintinueve"];
const T = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const H = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];

/** a whole number (0 – 999 999 999) in Spanish words, without accents */
export function esNumber(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999_999) return String(n);
  if (n < 30) return U[n];
  if (n < 100) { const t = Math.floor(n / 10), u = n % 10; return u === 0 ? T[t] : `${T[t]} y ${U[u]}`; }
  if (n < 1000) { if (n === 100) return "cien"; const h = Math.floor(n / 100), r = n % 100; return r ? `${H[h]} ${esNumber(r)}` : H[h]; }
  if (n < 1_000_000) { const k = Math.floor(n / 1000), r = n % 1000; const m = k === 1 ? "mil" : `${esNumber(k)} mil`; return r ? `${m} ${esNumber(r)}` : m; }
  const mm = Math.floor(n / 1_000_000), r = n % 1_000_000;
  const m = mm === 1 ? "un millon" : `${esNumber(mm)} millones`;
  return r ? `${m} ${esNumber(r)}` : m;
}
/** a group with a leading 0 ("06") is said digit by digit ("cero seis"); any other number as one number */
const say = (d: string) => (/^0\d/.test(d) ? d.split("").map((c) => U[Number(c)]).join(" ") : esNumber(Number(d)));
const deaccent = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

export function listenWords(s: string): string[] {
  return deaccent(s.toLowerCase())
    .replace(/[’‘`´]/g, "'")
    .replace(/(\d{1,3})\.(\d{3})(?!\d)/g, "$1$2") // "1.500" (Spanish thousands) = 1500
    .replace(/(\d{1,3})\.(\d{3})(?!\d)/g, "$1$2") // "1.500.000"
    .replace(/€/g, " euros ")
    .replace(/%/g, " por ciento ")
    .replace(/(\d)\s?km\b/g, "$1 kilometros")
    .replace(/(\d)[:.,](\d)/g, "$1 $2")
    .replace(/(\d)\s?h\b/g, "$1 horas")
    .replace(/(\d)\s?(º|ª|o|a)\b/g, "$1")
    .replace(/([a-zñ])(\d)/g, "$1 $2")
    .replace(/(\d)([a-zñ])/g, "$1 $2")
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((w) => (/^\d+$/.test(w) ? say(w).split(/\s+/) : [w]));
}

function align(a: string[], b: string[]): { matched: number; longestGap: number } {
  const dp = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  const hit = new Array<boolean>(a.length).fill(false);
  for (let i = a.length, j = b.length; i > 0 && j > 0; ) {
    if (a[i - 1] === b[j - 1]) { hit[i - 1] = true; i--; j--; } else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
  }
  let gap = 0, run = 0;
  for (const h of hit) { run = h ? 0 : run + 1; gap = Math.max(gap, run); }
  return { matched: dp[a.length][b.length], longestGap: gap };
}

/**
 * RR-495b · an on-the-hour clock time the way Spanish SAYS it: "las 14:00" is read "las dos" (the voice does, and so does a person),
 * "las 11:00" is "las once". The script's "HH:00" becomes the spoken hour (13–23 → 1–11, 0 → 12), so a clip that says the time right
 * is not failed for it; a clip that says a different hour still misses that word.
 */
export const spokenClock = (s: string) => s.replace(/\b([01]?\d|2[0-3]):00\b/g, (_m, h: string) => { const n = Number(h); return String(n === 0 ? 12 : n > 12 ? n - 12 : n); });

function judgeWords(script: string, heard: string): { ok: boolean; recall: number; longestGap: number } {
  const want = listenWords(script);
  const got = listenWords(heard);
  if (!want.length) return { ok: false, recall: 0, longestGap: 0 };
  const { matched, longestGap } = align(want, got);
  const recall = matched / want.length;
  return { ok: recall >= LISTEN_MIN_RECALL && longestGap <= LISTEN_MAX_GAP, recall: Math.round(recall * 1000) / 1000, longestGap };
}

// the number words of a normalised text, in order ("y" left out: it is also the word "and")
const NUMBER_WORDS = new Set([...U, ...T.filter(Boolean), ...H.filter(Boolean), "cien", "mil", "millon", "millones", "un"]);
const numberWords = (s: string) => listenWords(s).filter((w) => NUMBER_WORDS.has(w));

export function judgeClip(script: string, heard: string): { ok: boolean; recall: number; longestGap: number } {
  const plain = judgeWords(script, heard);
  if (plain.ok || spokenClock(script) === script) return plain;
  // the spoken-clock reading counts only when EVERY number is heard, in order: the times are often the answer options
  const clock = judgeWords(spokenClock(script), heard);
  const sameNumbers = numberWords(spokenClock(script)).join(" ") === numberWords(heard).join(" ");
  return clock.ok && sameNumbers ? clock : plain;
}
