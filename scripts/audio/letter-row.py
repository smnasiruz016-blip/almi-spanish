# A ROW OF LETTERS ("Eñe, o, pe, cu …") that neither ear-check.py nor short-clips.py can judge as a whole: the listener writes "cu" as C, U.
# The clip is cut at its pauses, there must be exactly one part for each letter, and short-clips.py judges every part on its own against
# the names of all letters (same rule, same limits). The row passes only when every letter passes. Nobody has listened to it.
#
#   python scripts/audio/letter-row.py c0040
import json
import pathlib
import subprocess
import sys
import tempfile
import wave

import numpy as np

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ROOT = pathlib.Path(__file__).resolve().parents[2]
A = ROOT / "scripts/teach/audio"
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0
SR, PAUSE = 24000, 0.18  # seconds of quiet that part two letters
NAMES = "a be ce de e efe ge hache i jota ka ele eme ene eñe o pe cu erre ese te u uve equis ye zeta".split() + ["ce, u", "uve doble", "i griega"]
read = lambda p: json.loads(pathlib.Path(p).read_text(encoding="utf-8"))


def parts(path):
    with wave.open(str(path)) as f:
        assert (f.getframerate(), f.getnchannels(), f.getsampwidth()) == (SR, 1, 2), "render-edge.py writes 24 kHz mono"
        x = np.frombuffer(f.readframes(f.getnframes()), np.int16)
    step = SR // 100
    loud = [i for i in range(0, len(x), step) if np.abs(x[i:i + step].astype(int)).max() > 260]
    cut = [[loud[0], loud[0]]]
    for i in loud[1:]:
        if i - cut[-1][1] > PAUSE * SR:
            cut.append([i, i])
        cut[-1][1] = i
    pad = SR // 20
    return [x[max(0, a - pad): b + step + pad] for a, b in cut]


def main(cid):
    job, report = next(j for j in read(A / "jobs.json")["jobs"] if j["id"] == cid)["lines"][0], read(A / "ear-check.json")
    row = [w.strip().strip(".").lower() for w in job["text"].split(",")]
    said = job.get("say", "").split()  # each letter as the row says it, so its length is compared with the same reading
    got = parts(ROOT / read(A / "renders.json")[cid]["pieces"][0])
    if len(got) != len(row):
        sys.exit(f"FAIL {cid}: {len(got)} parts between the pauses, {len(row)} letters in the text")
    with tempfile.TemporaryDirectory() as d:
        D, line = pathlib.Path(d), {k: v for k, v in job.items() if k not in ("text", "say")}
        jobs, renders, clips = [], {}, {}
        for k, (name, x) in enumerate(zip(row, got)):
            with wave.open(str(D / f"{k}.wav"), "wb") as f:
                f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(x.tobytes())
            jobs.append({"id": f"L{k}", "lines": [{**line, "text": name, **({"say": said[k]} if len(said) == len(row) else {})}]})
            renders[f"L{k}"] = {"pieces": [str(D / f"{k}.wav")]}
            clips[f"L{k}"] = {"pass": False, "sha": str(k), "lengthOk": True, "lines": [{"text": name}]}
        jobs += [{"id": f"N{k}", "lines": [{**line, "text": n}]} for k, n in enumerate(NAMES)]
        for name, o in (("jobs", {"jobs": jobs}), ("renders", renders), ("report", {"clips": clips})):
            (D / f"{name}.json").write_text(json.dumps(o, ensure_ascii=False), encoding="utf-8")
        subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name("short-clips.py")), "--jobs", str(D / "jobs.json"), "--renders", str(D / "renders.json"), "--report", str(D / "report.json"), "--only", ",".join(clips), "--threads", "8"], check=True, creationflags=NO_WINDOW)
        out = read(D / "short-clips.part1")
    for k, n in enumerate(row):
        v = out.get(f"L{k}", {})
        print("PASS" if v.get("pass") else "FAIL", n, v.get("evidence"), flush=True)
    ok = len(out) == len(row) and all(v["pass"] for v in out.values())
    c = report["clips"][cid]
    if ok:
        c["lines"][0].update({"pass": True, "by": "cut at its pauses, every letter chosen against all letter names", "evidence": " | ".join(f"{n}: {out[f'L{k}']['evidence']}" for k, n in enumerate(row))})
        c["pass"] = c["lengthOk"]
        (A / "ear-check.json").write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{'PASS' if ok else 'FAIL'} {cid}: {sum(v['pass'] for v in out.values())} of {len(row)} letters")
    sys.exit(0 if ok else 1)


main(sys.argv[1])
