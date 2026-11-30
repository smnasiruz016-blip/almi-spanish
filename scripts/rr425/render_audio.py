# RR-425 G5 · renders every clip of jobs.json with the free Edge voices (edge-tts, no key, no account, no cost), line by line,
# then joins the lines with a short pause (ffmpeg from imageio-ffmpeg) into one mp3: 24 kHz, mono, 48 kbit/s. The text of a line is
# exactly the job's line text (the script without its speaker label): audio generation never rewrites a script.
# Pattern: almi-det scripts/rr419/render_audio.py, with a few clips in parallel. A clip already rendered (in rendered.json, file present)
# is skipped, so a stopped run continues where it stopped.
#   python -I scripts/rr425/render_audio.py scripts/rr425/_work/jobs.json [--only KEY] [--par 6]
import asyncio, json, os, subprocess, sys, tempfile
import edge_tts, imageio_ffmpeg, av

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
PAUSE_S = 0.45
# no console window for ffmpeg on Windows (the owner's screen must not fill with windows)
NO_WINDOW = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {}

async def line_mp3(text, voice, pitch, out):
    err = None
    for attempt in range(5):
        try:
            # a request the free service never answers must not hang the run: give each line 120 s, then try again
            await asyncio.wait_for(edge_tts.Communicate(text, voice, **({"pitch": pitch} if pitch else {})).save(out), timeout=120)
            # the free service sometimes stops early and returns a cut-off line (RR-420: 8 of 366 clips; RR-423: 2 of 568). A Spanish
            # line takes about 13.4 characters a second (median of the 562 RR-425 clips; fastest 18.6); faster than 26 means words are missing: try again.
            if os.path.getsize(out) > 0 and duration(out) >= len(text) / 26:
                return
            err = RuntimeError(f"cut-off audio: {duration(out) if os.path.getsize(out) else 0} s for {len(text)} characters")
        except Exception as e:  # the free service sometimes drops a request: try again, then fail loudly
            err = e
        await asyncio.sleep(2 + attempt * 3)
    raise RuntimeError(f"edge-tts failed for voice {voice}: {err!r}")

def duration(path):
    with av.open(path) as c:
        return round(float(c.duration / 1_000_000), 2) if c.duration else 0.0

def run(args):
    subprocess.run(args, check=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, **NO_WINDOW)

async def render(job, tmp):
    parts = []
    for i, l in enumerate(job["lines"]):
        f = os.path.join(tmp, f"{job['key']}-{i}.mp3")
        await line_mp3(l["text"], l["voice"], l.get("pitch"), f)
        parts.append(f)
    silence = os.path.join(tmp, "pause.mp3")  # the same codec as Edge's lines (24 kHz mono mp3), so the concat demuxer can join them
    if not os.path.exists(silence):
        await asyncio.to_thread(run, [FFMPEG, "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", str(PAUSE_S), "-codec:a", "libmp3lame", "-b:a", "48k", silence])
    lst = os.path.join(tmp, f"{job['key']}.txt")
    with open(lst, "w", encoding="utf-8") as fh:
        for i, p in enumerate(parts):
            if i:
                fh.write(f"file '{silence}'\n")
            fh.write(f"file '{p}'\n")
    os.makedirs(os.path.dirname(job["file"]), exist_ok=True)
    tmp_out = job["file"] + ".part.mp3"
    await asyncio.to_thread(run, [FFMPEG, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-ac", "1", "-ar", "24000", "-b:a", "48k", "-codec:a", "libmp3lame", "-map_metadata", "-1", tmp_out])
    os.replace(tmp_out, job["file"])
    for p in parts:
        os.remove(p)
    return {"bytes": os.path.getsize(job["file"]), "durationSec": duration(job["file"]), "lines": len(parts)}

async def main():
    jobs_path = sys.argv[1]
    only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
    par = int(sys.argv[sys.argv.index("--par") + 1]) if "--par" in sys.argv else 6
    jobs = json.load(open(jobs_path, encoding="utf-8"))
    out_path = os.path.join(os.path.dirname(jobs_path), "rendered.json")
    done = json.load(open(out_path, encoding="utf-8")) if os.path.exists(out_path) else {}
    todo = [j for j in jobs if (not only or j["key"] == only) and not (j["key"] in done and os.path.exists(j["file"]))]
    print(f"to render: {len(todo)} of {len(jobs)}", flush=True)
    sem = asyncio.Semaphore(par)
    lock = asyncio.Lock()
    with tempfile.TemporaryDirectory() as tmp:
        async def one(j):
            async with sem:
                r = await render(j, tmp)
            async with lock:
                done[j["key"]] = r
                json.dump(done, open(out_path, "w", encoding="utf-8"), indent=1)
                print(f"  ok {j['key']}: {r['lines']} lines, {r['durationSec']} s, {r['bytes'] // 1024} KB ({len(done)} done)", flush=True)
        await asyncio.gather(*(one(j) for j in todo))
    print(f"rendered {len(done)} clips; total {round(sum(x['durationSec'] for x in done.values()) / 60, 1)} min", flush=True)

asyncio.run(main())
