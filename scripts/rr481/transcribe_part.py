# RR-481 (from scripts/rr425/transcribe_part.py, own paths) · the listen check's ears, in parallel (the RR-419 pattern): worker K of N
# transcribes every N-th clip of jobs.json that no ear has heard yet, with offline faster-whisper (a model already on this
# computer, CPU, no network, language Spanish), into its own file _work/transcripts.<model>.partK.json. The judging is done in
# TypeScript (scripts/rr481/listen-check.mts with src/lib/rr425/listen-check.ts).
#   python -I scripts/rr481/transcribe_part.py scripts/rr481/_work/jobs.json K N [--model small|base] [--only ids.txt]
#   python -I scripts/rr481/transcribe_part.py --merge N [--model small|base]
# Ears: small → scripts/rr481/transcripts.json; base → transcripts2.json; medium (third ear, for clips neither passed) → transcripts3.json. --only = hear just these clip ids (e.g.
# the clips the first ear did not pass).
import json, os, sys
os.environ.setdefault("HF_HUB_OFFLINE", "1")

WORK = os.path.join("scripts", "rr481", "_work")
MAINS = {"small": os.path.join("scripts", "rr481", "transcripts.json"), "base": os.path.join("scripts", "rr481", "transcripts2.json"), "medium": os.path.join("scripts", "rr481", "transcripts3.json"), "large-v3": os.path.join("scripts", "rr481", "transcripts4.json")}

def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default

def load(p):
    return json.load(open(p, encoding="utf-8"))["clips"] if os.path.exists(p) else {}

def part_file(name, k):
    # the small ear's first parts (before the base ear existed) keep their old name
    return os.path.join(WORK, f"transcripts.part{k}.json" if name == "small" else f"transcripts.{name}.part{k}.json")

def merge(n, name):
    main = MAINS[name]
    out = json.load(open(main, encoding="utf-8")) if os.path.exists(main) else {"model": f"faster-whisper {name}", "clips": {}}
    for k in range(n):
        p = part_file(name, k)
        if os.path.exists(p):
            out["clips"].update(json.load(open(p, encoding="utf-8"))["clips"])
    out["clips"] = dict(sorted(out["clips"].items()))
    json.dump(out, open(main, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(f"merged ({name}): {len(out['clips'])} clips")

def main():
    name = arg("--model", "small")
    if sys.argv[1] == "--merge":
        return merge(int(sys.argv[2]), name)
    from faster_whisper import WhisperModel
    jobs = json.load(open(sys.argv[1], encoding="utf-8"))
    k, n = int(sys.argv[2]), int(sys.argv[3])
    only = set(open(arg("--only"), encoding="utf-8").read().split()) if arg("--only") else None
    done = load(MAINS[name])
    part = part_file(name, k)
    out = json.load(open(part, encoding="utf-8")) if os.path.exists(part) else {"model": f"faster-whisper {name}", "clips": {}}
    model = WhisperModel(name, device="cpu", compute_type="int8", cpu_threads=4, local_files_only=True)
    todo = [j for j in jobs if (only is None or j["key"] in only) and j["key"] not in done and j["key"] not in out["clips"] and os.path.exists(j["file"])]
    for i, j in enumerate(todo):
        if i % n != k:
            continue
        segs, _ = model.transcribe(j["file"], language="es", beam_size=5, vad_filter=False)
        out["clips"][j["key"]] = " ".join(s.text.strip() for s in segs)
        json.dump(out, open(part, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        print(f"  heard {j['key']}", flush=True)
    print(f"worker {k}/{n} ({name}): {len(out['clips'])} clips")

main()
