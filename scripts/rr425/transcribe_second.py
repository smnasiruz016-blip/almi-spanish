# RR-425 G5 · the listen check's SECOND ear, only for clips the first ear (faster-whisper small) did not pass: offline faster-whisper
# "medium" (already on this computer, CPU, no network), Spanish, and condition_on_previous_text=False, so a sentence the clip says
# twice on purpose (a phone number repeated back) is not merged into one. Writes scripts/rr425/transcripts2.json { model, clips }.
# A clip passes the listen check when either ear hears it (src/lib/rr425/listen-check.ts judges both); a cut-off clip fails both.
#   python -I scripts/rr425/transcribe_second.py scripts/rr425/_work/jobs.json ID [ID ...]
# RR-425 THIRD ear (--third): the same, with faster-whisper large-v3 (also offline on this computer), into transcripts3.json, only for
# clips neither small nor medium passed (one clip: an idiom, "Ni fu ni fa", that both smaller ears wrote as "Ni funiza").
#   python -I scripts/rr425/transcribe_second.py scripts/rr425/_work/jobs.json --third ID [ID ...]
import json, os, sys
os.environ.setdefault("HF_HUB_OFFLINE", "1")
from faster_whisper import WhisperModel

THIRD = "--third" in sys.argv
OUT = os.path.join("scripts", "rr425", "transcripts3.json" if THIRD else "transcripts2.json")
MODEL = "large-v3" if THIRD else "medium"

def main():
    jobs = {j["key"]: j for j in json.load(open(sys.argv[1], encoding="utf-8"))}
    ids = [a for a in sys.argv[2:] if a != "--third"]
    out = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {"model": f"faster-whisper {MODEL} (condition_on_previous_text=False)", "clips": {}}
    model = WhisperModel(MODEL, device="cpu", compute_type="int8", cpu_threads=8, local_files_only=True)
    for i in ids:
        segs, _ = model.transcribe(jobs[i]["file"], language="es", beam_size=5, vad_filter=False, condition_on_previous_text=False)
        out["clips"][i] = " ".join(s.text.strip() for s in segs)
        json.dump(out, open(OUT, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        print(f"  heard {i}", flush=True)
    out["clips"] = dict(sorted(out["clips"].items()))
    json.dump(out, open(OUT, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(f"second ear: {len(ids)} clips")

main()
