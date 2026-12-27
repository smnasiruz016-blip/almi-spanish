# EAR CHECK, sentence by sentence (offline, faster-whisper, Spanish). Every piece rendered by render-edge.py is written down by the model and
# compared with the sentence of the pack. A clip passes only if EVERY word is there, in order, with no word more, AND the clip is as long as
# its pieces (a clip cut in the join fails here).
#
#   python scripts/audio/ear-check.py                    → scripts/teach/audio/ear-check.json
#   python scripts/audio/ear-check.py --red              self-test: every clip is compared with ANOTHER clip's sentence; all must fail
#   --model small,medium,large-v3                        the first model hears everything, the next ones only what failed so far
#   --keep                                               do not hear again a clip that passed for this same file (never after render-edge.py --all)
#   --part 1/2 --part 2/2, then --merge                  hear the list in parts at the same time
#
# Compare rule (ours, stated once): capitals and punctuation do not count; a number in digits is the number in words; a letter is its name
# (B = be). Spellings with the SAME SOUND in Spanish are the same: silent h, b/v, ll/y, and the accent that only tells two words of one sound
# apart (tu/tú, que/qué, SAME below). Every other accent counts: "esta" for "está", "trabajo" for "trabajó" fails. There is no "nearly
# right". What fails is judged by short-clips.py or rendered again, never waved through.
import argparse
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import unicodedata

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = pathlib.Path(__file__).resolve().parents[2]
ONES = "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve".split()
TENS = "_ _ _ treinta cuarenta cincuenta sesenta setenta ochenta noventa".split()
HUNDREDS = "_ ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos".split()
LETTERS = dict(zip("abcdefghijklmnñopqrstuvwxyz", "a be ce de e efe ge hache i jota ka ele eme ene eñe o pe cu erre ese te u uve uvedoble equis ye zeta".split()))
# one sound, two spellings (the accent only tells the words apart on paper), and the names of the course as the listener spells them
SAME = ["tu tú", "el él", "si sí", "mi mí", "te té", "se sé", "que qué", "de dé", "como cómo", "donde dónde", "cuando cuándo", "cuanto cuánto", "cuanta cuánta", "cuantos cuántos", "cuantas cuántas",
        "quien quién", "quienes quiénes", "cual cuál", "adonde adónde", "solo sólo", "este éste", "esta ésta_", "aun aún", "mas más", "ali alí aly", "amina aminah", "omar ómar", "sana sanah", "islamabad islamábad", "criquet críquet cricket", "yersey jersey", "ka ca_", "guasap whatsapp wasap", "raza razza"]


def number(n):
    if n < 30:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + ("" if n % 10 == 0 else " y " + ONES[n % 10])
    if n == 100:
        return "cien"
    if n < 1000:
        return HUNDREDS[n // 100] + ("" if n % 100 == 0 else " " + number(n % 100))
    if n < 10000:
        return ("mil" if n < 2000 else ONES[n // 1000] + " mil") + ("" if n % 1000 == 0 else " " + number(n % 1000))
    return " ".join(ONES[int(d)] for d in str(n))


def sound(w):
    """the spelling without what is not heard"""
    return re.sub(r"qu(?=[eiéí])", "k", re.sub(r"(?<!c)h", "", w)).replace("v", "b").replace("ll", "y")


CLASS = {}
for group in SAME:
    g = [sound(w) for w in group.split()]
    for w in g:
        CLASS[w] = g[0]


def clock(h, m):
    h, m = int(h), int(m)
    return ("una" if h == 1 else number(h)) + ("" if m == 0 else " y media" if m == 30 else " y cuarto" if m == 15 else f" y {number(m)}")


def words(s, digits="number", letters=False):
    """what is heard, as a list of sounds-alike classes"""
    s = unicodedata.normalize("NFC", s)
    if letters:  # A, be, ce → the listener writes ABC
        s = re.sub(r"\b[A-ZÑ]{4,}\b", lambda m: " ".join(m[0]), s)
    s = re.sub(r"\ben frente\b", "enfrente", re.sub(r"\buve doble\b", "uvedoble", s.lower()) if letters else s.lower())
    s = re.sub(r"\b(\d{1,2})[:.](\d\d)\b", lambda m: clock(m[1], m[2]), s)
    s = re.sub(r"(?<=\d)\.(?=\d{3}\b)", "", s)
    s = re.sub(r"\b1 (?=de\b)", "uno ", s)
    s = re.sub(r"(\d+) ?€", r"\1 euros", s)
    s = re.sub(r"\d+", (lambda m: " " + number(int(m[0])) + " ") if digits == "number" else (lambda m: " " + " ".join(ONES[int(d)] for d in m[0]) + " "), s)
    s = re.sub(r"\bsr\b\.?", "señor", re.sub(r"\bsra\b\.?", "señora", s))
    out = []
    for w in re.findall(r"[a-záéíóúüñ]+", s):
        w = sound(LETTERS[w] if letters and len(w) == 1 else w)
        out.append(CLASS.get(w, w))
    return out


SESEO = ("es-MX", "es-US")  # these voices say ce, ci and z as s; the voices of Spain do not, and there it stays a fault


def same(want, heard, voice=""):
    if voice.startswith(SESEO):
        plain = lambda s: re.sub(r"c(?=[eiéí])|z", "s", s)
        if [plain(w) for w in words(want)] == [plain(w) for w in words(heard)]:
            return True
    a = words(want)
    if a in (words(heard), words(heard, "digits")) or words(want, letters=True) == words(heard, letters=True):
        return True
    # letters said one by one may be written as one word: R, A, Z, A → RAZA; a spelled name in the pack is R-A-Z-A
    if re.search(r"\b[A-ZÑ][-,] ?[A-ZÑ]\b", want):
        raw = lambda s: re.sub(r"[^a-zñ]", "", s.lower())
        return raw(want) == raw(heard)
    return False


def duration(path):
    import imageio_ffmpeg
    r = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-hide_banner", "-i", str(path), "-f", "null", "-"], capture_output=True, text=True, creationflags=0x08000000 if sys.platform == "win32" else 0)
    h, mi, s = re.findall(r"time=(\d+):(\d+):(\d+\.\d+)", r.stderr)[-1]
    return int(h) * 3600 + int(mi) * 60 + float(s)


def sha(path):
    return hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest()[:16]


def hear(model, paths, prompt, mute, frames, size=12, beam=5):
    """writes down many short clips together: the same model, prompt and search as one by one, only several clips at a time"""
    import ctranslate2
    import numpy as np
    from faster_whisper.audio import decode_audio, pad_or_trim
    from faster_whisper.tokenizer import Tokenizer
    tk = Tokenizer(model.hf_tokenizer, True, task="transcribe", language="es")
    start = [tk.sot_prev, *tk.encode(" " + prompt.strip()), *tk.sot_sequence, tk.no_timestamps]
    for i in range(0, len(paths), size):
        part = paths[i:i + size]
        x = np.stack([pad_or_trim(model.feature_extractor(decode_audio(str(p)))[:, :frames], frames) for p in part]).astype(np.float32)
        enc = model.model.encode(ctranslate2.StorageView.from_array(np.ascontiguousarray(x)))
        for r in model.model.generate(enc, [start] * len(part), beam_size=beam, max_length=len(start) + 80, suppress_blank=True, suppress_tokens=mute):
            yield tk.decode([t for t in r.sequences_ids[0] if t < tk.eot]).strip()


def main():
    ap = argparse.ArgumentParser()
    A = ROOT / "scripts/teach/audio"
    ap.add_argument("--jobs", default=str(A / "jobs.json"))
    ap.add_argument("--renders", default=str(A / "renders.json"))
    ap.add_argument("--report", default=str(A / "ear-check.json"))
    ap.add_argument("--out-dir", default=str(ROOT / "public/teach/audio"))
    ap.add_argument("--model", default="small@6,small,medium,medium#,large-v3#,large-v3")
    ap.add_argument("--red", action="store_true")
    ap.add_argument("--keep", action="store_true")
    ap.add_argument("--part", default="1/1")
    ap.add_argument("--merge", action="store_true")
    ap.add_argument("--threads", type=int, default=6)
    a = ap.parse_args()
    read = lambda p: json.loads(pathlib.Path(p).read_text(encoding="utf-8"))
    doc, renders, out_dir = read(a.jobs), read(a.renders), pathlib.Path(a.out_dir)
    k, n = map(int, a.part.split("/"))
    part = lambda i: pathlib.Path(f"{a.report}.part{i}")

    def write(clips):
        rule = "every word, in order, none more (numbers, letter names and spellings of the same sound are equal); length within 0.35 s; what it could not confirm: scripts/audio/short-clips.py (field 'by')"
        pathlib.Path(a.report).write_text(json.dumps({"packVersion": doc["packVersion"], "rule": rule, "clips": clips}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        good = sum(c["pass"] for c in clips.values())
        print(f"ear check: {good}/{len(clips)} clips pass → {a.report}")
        return good == len(clips)

    if a.merge:
        clips = {}
        for i in range(1, n + 1):
            clips.update(read(part(i)))
        missing = [j["id"] for j in doc["jobs"] if j["id"] not in clips]
        if missing:
            sys.exit(f"{len(missing)} clips were not heard: the parts are not complete")
        ok = write({j["id"]: clips[j["id"]] for j in doc["jobs"]})
        for i in range(1, n + 1):
            part(i).unlink()
        sys.exit(0 if ok else 1)

    jobs = [j for i, j in enumerate(doc["jobs"]) if i % n == k - 1]
    piece = lambda j, i: ROOT / renders[j["id"]]["pieces"][i]
    old = read(a.report)["clips"] if a.keep and pathlib.Path(a.report).exists() else {}
    kept = {j["id"]: old[j["id"]] for j in jobs if j["id"] in renders and old.get(j["id"], {}).get("pass") and old[j["id"]].get("sha") == sha(out_dir / renders[j["id"]]["file"])}
    todo = [(j["id"], i, line["text"]) for j in jobs if j["id"] in renders and j["id"] not in kept for i, line in enumerate(j["lines"])]
    if a.red:
        todo = [(x[0], x[1], next(y[2] for y in todo[i + 1:] + todo[:i] if words(y[2]) != words(x[2]))) for i, x in enumerate(todo)]
    by = {j["id"]: j for j in jobs}
    voice = lambda t: by[t[0]]["lines"][t[1]]["voice"]
    from faster_whisper import WhisperModel
    # Whisper fills every clip up to 30 s with silence. "small@6" fills only to 6 s (5 times faster); what it
    # What was heard is kept as it goes (by file, text and model), so a stopped run carries on. --red never reads or writes it.
    log = pathlib.Path(f"{a.report}.heard{k}of{n}.jsonl")
    seen = {} if a.red or not log.exists() else {tuple(r[:4]): r[4] for r in map(json.loads, log.read_text(encoding="utf-8").splitlines())}
    best = {}  # does not confirm is heard again with the full window. A clip longer than 5 s is never heard with the short one.
    for name in a.model.split(","):
        left = [t for t in todo if not best.get(t[:2], ("", False))[1]]
        if not left:
            break
        spelled = name.endswith("#")  # "medium#": no digit may be written, so "el veinte de mayo" cannot come back as "20 de mayo"; sentences only
        size, _, window = name.rstrip("#").partition("@")
        frames = int(window or 30) * 100
        if window:
            left = [t for t in left if duration(piece(by[t[0]], t[1])) <= int(window) - 1]
        if spelled:
            left = [t for t in left if len(t[2].split()) >= 3]
        key = lambda t: (t[0], t[1], sha(piece(by[t[0]], t[1])), name)
        known = [(t, seen[key(t)]) for t in left if key(t) in seen]
        for t, heard in known:
            ok = same(t[2], heard, voice(t))
            if ok or t[:2] not in best or name.startswith("large-v3"):
                best[t[:2]] = (heard, ok, name)
        everyone, left = left, [t for t in left if key(t) not in seen]
        if not left:
            print(f"{name}: {len(everyone)} heard before, {sum(1 for t in everyone if best[t[:2]][1])} pass", flush=True)
            continue
        model = WhisperModel(size, device="cpu", compute_type="int8", cpu_threads=a.threads)
        mute = [-1] + ([i for w, i in model.hf_tokenizer.get_vocab().items() if re.search(r"\d", w) and not w.startswith("<|")] if spelled else [])
        prompt = "Español de España. Carmen Ortega, Javier Martín, Ali Raza, Amina Benali, Diego Hernández, Omar, Sana, Lahore, Rabat."
        for c, (t, heard) in enumerate(zip(left, hear(model, [piece(by[t[0]], t[1]) for t in left], prompt, mute, frames, size=12 if size == "small" else 3))):
            ok = same(t[2], heard, voice(t))
            if ok or t[:2] not in best or name.startswith("large-v3"):
                best[t[:2]] = (heard, ok, name)
            if not a.red:
                with log.open("a", encoding="utf-8") as out:
                    out.write(json.dumps([*key(t), heard], ensure_ascii=False) + "\n")
            if (c + 1) % 100 == 0:
                print(f"{name}: {c + 1} of {len(left)} heard", flush=True)
        print(f"{name}: {len(everyone)} heard, {sum(1 for t in everyone if best[t[:2]][1])} pass", flush=True)
        del model

    if a.red:
        blind = [t for t in todo if best[t[:2]][1]]
        for t in blind[:10]:
            print(f"BLIND {t[2]} ← {best[t[:2]][0]}")
        print(f"EAR CHECK --red: {'all ' + str(len(todo)) + ' wrong sentences caught' if not blind else str(len(blind)) + ' NOT caught'}")
        sys.exit(1 if blind else 0)
    clips = {}
    for j in jobs:
        i = j["id"]
        if i in kept:
            clips[i] = kept[i]
        elif i not in renders:
            clips[i] = {"pass": False, "reason": "not rendered", "lines": [{"text": x["text"], "pass": False} for x in j["lines"]]}
        else:
            lines = [{"text": x["text"], "heard": best[(i, q)][0], "pass": best[(i, q)][1], "model": best[(i, q)][2]} for q, x in enumerate(j["lines"])]
            whole, parts = duration(out_dir / renders[i]["file"]), sum(duration(piece(j, q)) for q in range(len(j["lines"]))) + 0.45 * (len(j["lines"]) - 1)
            fits = abs(whole - parts) <= 0.35
            clips[i] = {"pass": fits and all(x["pass"] for x in lines), "sha": sha(out_dir / renders[i]["file"]), "seconds": whole, "lengthOk": fits, "lines": lines}
    if n > 1:
        part(k).write_text(json.dumps(clips, ensure_ascii=False), encoding="utf-8")
        print(f"part {a.part}: {sum(c['pass'] for c in clips.values())}/{len(clips)} pass")
        return
    sys.exit(0 if write(clips) else 1)


if __name__ == "__main__":
    main()
